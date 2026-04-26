import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone

# Avoid visually-ambiguous chars (0/O, 1/I/L)
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_GROUP_LEN = 4
CODE_GROUPS = 2
ONLINE_THRESHOLD_SECONDS = 60


def generate_code() -> str:
    while True:
        suffix = "-".join(
            "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_GROUP_LEN))
            for _ in range(CODE_GROUPS)
        )
        code = f"CB-{suffix}"
        if not Activation.objects.filter(code=code).exists():
            return code


class Activation(models.Model):
    """
    1 user ↔ 1 activation code ↔ 1 machine.

    The plugin sends `code` + `machine_fingerprint` on every WS connect.
    The first connect with a given code binds that fingerprint forever
    (until the user resets via the mini app — capped to once per day).
    """
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="activation",
    )
    code = models.CharField(max_length=20, unique=True, db_index=True)
    machine_fingerprint = models.CharField(max_length=128, null=True, blank=True)
    bound_at = models.DateTimeField(null=True, blank=True)
    last_seen_at = models.DateTimeField(null=True, blank=True)
    last_reset_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "agent_activation"
        verbose_name = "에이전트 활성화"
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.code

    @property
    def is_bound(self) -> bool:
        return self.machine_fingerprint is not None

    @property
    def is_online(self) -> bool:
        if not self.last_seen_at:
            return False
        return (timezone.now() - self.last_seen_at).total_seconds() < ONLINE_THRESHOLD_SECONDS


class ProviderKindChoices(models.TextChoices):
    LOCAL = "local", "Local"
    CLOUD = "cloud", "Cloud"


class Telemetry(models.Model):
    """
    One row per inference reported by the plugin. Idempotent on
    (user, inference_id) so the plugin can safely retry.

    Both cloud (Anthropic, Google, OpenAI, …) and local (Ollama, vLLM, …)
    inferences are recorded. Only local rows earn `points_awarded`.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="telemetries",
    )
    activation = models.ForeignKey(
        Activation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="telemetries",
    )
    inference_id = models.CharField(max_length=64)

    # Provider classification — what plugin emitted this LLM call
    provider_kind = models.CharField(
        max_length=10,
        choices=ProviderKindChoices.choices,
        default=ProviderKindChoices.LOCAL,
    )
    provider_id = models.CharField(max_length=64, blank=True, default="")

    model_name = models.CharField(max_length=128)
    model_normalized = models.CharField(max_length=64)
    params_b = models.FloatField(default=0.0)

    in_tokens = models.PositiveIntegerField()
    out_tokens = models.PositiveIntegerField()

    actual_g_co2 = models.FloatField(default=0.0)         # emissions of THIS inference
    counterfactual_g_co2 = models.FloatField(default=0.0) # what cloud would have emitted
    saved_g_co2 = models.FloatField()            # max(0, cf − actual). 0 for cloud.
    points_awarded = models.PositiveIntegerField()  # 0 for cloud.

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "agent_telemetry"
        verbose_name = "텔레메트리"
        verbose_name_plural = verbose_name
        constraints = [
            models.UniqueConstraint(
                fields=["user", "inference_id"],
                name="uniq_user_inference",
            ),
        ]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["user", "provider_kind", "-created_at"]),
        ]

    def __str__(self):
        kind = self.provider_kind
        return f"{self.user_id} [{kind}/{self.provider_id}] {self.model_normalized} +{self.points_awarded}p"
