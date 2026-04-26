import asyncio
import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth import get_user_model
from django.db.models import F
from django.utils import timezone

from app.agent.carbon import score_inference
from app.agent.models import Activation, Telemetry

User = get_user_model()

logger = logging.getLogger(__name__)

AUTH_TIMEOUT_SECONDS = 5

# Custom WS close codes (4000-4999 = app-defined per RFC 6455)
CLOSE_AUTH_TIMEOUT = 4001
CLOSE_AUTH_MISSING_FIELDS = 4002
CLOSE_AUTH_INVALID = 4003
CLOSE_FINGERPRINT_MISMATCH = 4004


class AgentConsumer(AsyncWebsocketConsumer):
    """
    Handshake protocol:

      ► client connects to /ws/agent/
      ◄ server accepts (no auth yet — waits ≤ 5s for an `auth` frame)

      ► {"type": "auth", "code": "CB-XXXX-XXXX", "fingerprint": "<uuid>"}
      ◄ {"type": "auth_ok", "userId": <int>}              on success
      ◄ {"type": "auth_error", "message": "<reason>"}     then close

      ► {"type": "ping"}    every 30s from the plugin
      ◄ {"type": "pong"}    server bumps Activation.last_seen_at

      ► {"type": "telemetry", "inferenceId": "<uuid>",
         "model": "llama3:8b", "inTokens": 124, "outTokens": 318}
      ◄ {"type": "telemetry_ack", "ok": true,
         "savedG": 0.55, "points": 5, "duplicate": false}
    """

    activation_id: int | None = None
    user_id: int | None = None
    group_name: str | None = None
    auth_task: asyncio.Task | None = None

    async def connect(self):
        await self.accept()
        self.auth_task = asyncio.create_task(self._auth_timeout())

    async def disconnect(self, close_code):
        if self.auth_task and not self.auth_task.done():
            self.auth_task.cancel()
        if self.group_name:
            await self.channel_layer.group_discard(
                self.group_name, self.channel_name
            )

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data:
            return
        try:
            msg = json.loads(text_data)
        except json.JSONDecodeError:
            await self._send_json({"type": "error", "message": "invalid_json"})
            return

        msg_type = msg.get("type")

        if msg_type == "auth":
            await self._handle_auth(msg)
        elif msg_type == "ping":
            if self.activation_id is None:
                await self._send_json({"type": "error", "message": "not_authenticated"})
                return
            await self._touch_last_seen()
            await self._send_json({"type": "pong"})
        elif msg_type == "telemetry":
            if self.activation_id is None:
                await self._send_json({"type": "error", "message": "not_authenticated"})
                return
            ack = await self._record_telemetry(msg)
            await self._send_json({"type": "telemetry_ack", **ack})
        else:
            await self._send_json({"type": "error", "message": "unknown_type"})

    async def _auth_timeout(self):
        try:
            await asyncio.sleep(AUTH_TIMEOUT_SECONDS)
        except asyncio.CancelledError:
            return
        if self.activation_id is None:
            await self.close(code=CLOSE_AUTH_TIMEOUT)

    async def _handle_auth(self, msg):
        code = msg.get("code")
        fingerprint = msg.get("fingerprint")

        if not code or not fingerprint:
            await self._send_json(
                {"type": "auth_error", "message": "missing_fields"}
            )
            await self.close(code=CLOSE_AUTH_MISSING_FIELDS)
            return

        result = await self._authenticate(code, fingerprint)
        if not result["ok"]:
            await self._send_json(
                {"type": "auth_error", "message": result["error"]}
            )
            close_code = (
                CLOSE_FINGERPRINT_MISMATCH
                if result["error"] == "fingerprint_mismatch"
                else CLOSE_AUTH_INVALID
            )
            await self.close(code=close_code)
            return

        self.activation_id = result["activation_id"]
        self.user_id = result["user_id"]
        self.group_name = f"agent-user-{self.user_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)

        if self.auth_task:
            self.auth_task.cancel()
        await self._send_json(
            {"type": "auth_ok", "userId": result["user_id"]}
        )

    @database_sync_to_async
    def _authenticate(self, code: str, fingerprint: str) -> dict:
        try:
            activation = Activation.objects.select_related("user").get(code=code)
        except Activation.DoesNotExist:
            return {"ok": False, "error": "invalid_code"}

        now = timezone.now()
        if not activation.machine_fingerprint:
            # First-time bind
            activation.machine_fingerprint = fingerprint
            activation.bound_at = now
            activation.last_seen_at = now
            activation.save(
                update_fields=["machine_fingerprint", "bound_at", "last_seen_at"]
            )
        elif activation.machine_fingerprint != fingerprint:
            return {"ok": False, "error": "fingerprint_mismatch"}
        else:
            activation.last_seen_at = now
            activation.save(update_fields=["last_seen_at"])

        return {
            "ok": True,
            "activation_id": activation.id,
            "user_id": activation.user_id,
        }

    @database_sync_to_async
    def _touch_last_seen(self):
        if self.activation_id is None:
            return
        Activation.objects.filter(id=self.activation_id).update(
            last_seen_at=timezone.now()
        )

    @database_sync_to_async
    def _record_telemetry(self, msg: dict) -> dict:
        inference_id = msg.get("inferenceId")
        provider = msg.get("provider", "")
        model_raw = msg.get("model")
        in_tokens = msg.get("inTokens", 0)
        out_tokens = msg.get("outTokens", 0)

        if not inference_id or not model_raw:
            return {"ok": False, "error": "missing_fields"}

        try:
            in_tokens = int(in_tokens)
            out_tokens = int(out_tokens)
        except (TypeError, ValueError):
            return {"ok": False, "error": "invalid_tokens"}

        try:
            score = score_inference(provider, model_raw, in_tokens, out_tokens)
        except ValueError as e:
            return {"ok": False, "error": "invalid_tokens", "detail": str(e)}

        try:
            activation = Activation.objects.select_related("user").get(
                id=self.activation_id
            )
        except Activation.DoesNotExist:
            return {"ok": False, "error": "activation_gone"}

        user = activation.user
        is_local = score["provider_kind"] == "local"

        _, created = Telemetry.objects.get_or_create(
            user=user,
            inference_id=inference_id,
            defaults={
                "activation": activation,
                "provider_kind": score["provider_kind"],
                "provider_id": score["provider_id"],
                "model_name": model_raw,
                "model_normalized": score["model_normalized"],
                "params_b": score["params_b"],
                "in_tokens": in_tokens,
                "out_tokens": out_tokens,
                "actual_g_co2": score["actual_g"],
                "counterfactual_g_co2": score["counterfactual_g"],
                "saved_g_co2": score["saved_g"],
                "points_awarded": score["points"],
            },
        )

        if not created:
            return {
                "ok": True,
                "duplicate": True,
                "providerKind": score["provider_kind"],
                "actualG": score["actual_g"],
                "savedG": score["saved_g"],
                "points": score["points"],
            }

        # Atomic counter update — no read-modify-write race
        update_kwargs = {
            "points": F("points") + score["points"],
            "total_g_co2_saved": F("total_g_co2_saved") + score["saved_g"],
            "total_g_co2_emitted": F("total_g_co2_emitted") + score["actual_g"],
            "total_inferences": F("total_inferences") + 1,
        }
        if is_local:
            update_kwargs["total_local_inferences"] = F("total_local_inferences") + 1
        User.objects.filter(id=user.id).update(**update_kwargs)

        return {
            "ok": True,
            "duplicate": False,
            "providerKind": score["provider_kind"],
            "actualG": score["actual_g"],
            "savedG": score["saved_g"],
            "points": score["points"],
        }

    # ── Force-disconnect (mini-app pressed "Reset agent") ──────────
    async def agent_kick(self, event):
        """Polite frame then close — plugin will reconnect with fresh fingerprint."""
        await self._send_json({"type": "kicked", "reason": "reset"})
        await self.close(code=4005)

    async def _send_json(self, payload: dict):
        await self.send(text_data=json.dumps(payload))
