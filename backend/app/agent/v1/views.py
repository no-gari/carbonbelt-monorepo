from collections import defaultdict
from datetime import timedelta

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from app.agent.models import Activation, ProviderKindChoices, Telemetry, generate_code
from app.agent.v1.serializers import ActivationSerializer, AgentStatusSerializer

RESET_COOLDOWN = timedelta(hours=24)
MAX_STATS_DAYS = 90


class ActivationView(APIView):
    """POST /v1/agent/activation/ — get-or-create the caller's code."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        activation, _ = Activation.objects.get_or_create(
            user=request.user,
            defaults={"code": generate_code()},
        )
        return Response(
            ActivationSerializer(activation).data,
            status=status.HTTP_200_OK,
        )


class AgentStatusView(APIView):
    """GET /v1/agent/status/ — online state for the bound agent."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        activation = Activation.objects.filter(user=request.user).first()
        if activation is None:
            return Response(
                {
                    "code": None,
                    "is_bound": False,
                    "is_online": False,
                    "last_seen_at": None,
                },
                status=status.HTTP_200_OK,
            )
        return Response(
            AgentStatusSerializer(activation).data,
            status=status.HTTP_200_OK,
        )


class MeStatsView(APIView):
    """
    GET /v1/me/stats/?days=14

    Cumulative + daily breakdown by provider kind (cloud / local).

    Response shape:
      {
        totals: {
          gCo2Emitted, gCo2Saved, points, inferences, localInferences, cloudInferences
        },
        daily: [
          { date, cloudG, localG, savedG, points, cloudCount, localCount }, …
        ],
        byProvider: [
          { kind: "cloud"|"local", providerId, gCo2, count }, …
        ],
      }
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            days = int(request.query_params.get("days", 30))
        except (TypeError, ValueError):
            days = 30
        days = max(1, min(days, MAX_STATS_DAYS))

        user = request.user
        cutoff = timezone.now() - timedelta(days=days)

        # ── Daily series, split by provider kind ──────────────────────
        daily_rows = (
            Telemetry.objects
            .filter(user=user, created_at__gte=cutoff)
            .annotate(date=TruncDate("created_at"))
            .values("date", "provider_kind")
            .annotate(
                actual_g=Sum("actual_g_co2"),
                saved_g=Sum("saved_g_co2"),
                inferences=Count("id"),
                points=Sum("points_awarded"),
            )
            .order_by("date")
        )

        by_date: dict[str, dict] = defaultdict(
            lambda: {
                "cloudG": 0.0,
                "localG": 0.0,
                "savedG": 0.0,
                "points": 0,
                "cloudCount": 0,
                "localCount": 0,
            }
        )
        for row in daily_rows:
            key = row["date"].isoformat()
            bucket = by_date[key]
            actual = float(row["actual_g"] or 0)
            saved = float(row["saved_g"] or 0)
            count = int(row["inferences"] or 0)
            pts = int(row["points"] or 0)
            if row["provider_kind"] == ProviderKindChoices.LOCAL:
                bucket["localG"] += actual
                bucket["localCount"] += count
                bucket["savedG"] += saved
                bucket["points"] += pts
            else:
                bucket["cloudG"] += actual
                bucket["cloudCount"] += count

        daily = [{"date": d, **vals} for d, vals in sorted(by_date.items())]

        # ── Provider breakdown (whole window) ─────────────────────────
        provider_rows = (
            Telemetry.objects
            .filter(user=user, created_at__gte=cutoff)
            .values("provider_kind", "provider_id")
            .annotate(g_co2=Sum("actual_g_co2"), count=Count("id"))
            .order_by("-g_co2")
        )
        by_provider = [
            {
                "kind": r["provider_kind"],
                "provider_id": r["provider_id"] or "(unknown)",
                "g_co2": float(r["g_co2"] or 0),
                "count": int(r["count"] or 0),
            }
            for r in provider_rows
        ]

        return Response(
            {
                "totals": {
                    "g_co2_emitted": user.total_g_co2_emitted,
                    "g_co2_saved": user.total_g_co2_saved,
                    "points": user.points,
                    "inferences": user.total_inferences,
                    "local_inferences": user.total_local_inferences,
                    "cloud_inferences": user.total_inferences - user.total_local_inferences,
                },
                "daily": daily,
                "by_provider": by_provider,
            },
            status=status.HTTP_200_OK,
        )


class ActivationResetView(APIView):
    """POST /v1/agent/activation/reset/ — re-pair the code to a new machine."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        activation = Activation.objects.filter(user=request.user).first()
        if activation is None:
            return Response({"detail": "no_activation"}, status=status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        if (
            activation.last_reset_at
            and (now - activation.last_reset_at) < RESET_COOLDOWN
        ):
            retry_after_s = int(
                (RESET_COOLDOWN - (now - activation.last_reset_at)).total_seconds()
            )
            return Response(
                {"detail": "rate_limited", "retry_after_seconds": retry_after_s},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        activation.machine_fingerprint = None
        activation.bound_at = None
        activation.last_seen_at = None
        activation.last_reset_at = now
        activation.save(
            update_fields=[
                "machine_fingerprint",
                "bound_at",
                "last_seen_at",
                "last_reset_at",
                "updated_at",
            ]
        )

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"agent-user-{request.user.id}",
            {"type": "agent.kick"},
        )

        return Response(
            ActivationSerializer(activation).data,
            status=status.HTTP_200_OK,
        )
