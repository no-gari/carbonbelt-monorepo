from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as DjangoUserManager
from django.db import models
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken


class UserManager(DjangoUserManager):
    def _create_user(self, username, password, **extra_fields):
        username = self.model.normalize_username(username)
        user = self.model(username=username, **extra_fields)
        user.set_password(password)
        user.save()
        return user

    def create_user(self, username=None, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(username, password, **extra_fields)

    def create_superuser(self, username, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self._create_user(username, password, **extra_fields)


class SocialKindChoices(models.TextChoices):
    WORLDCHAIN = "worldchain", "WorldChain"
    EMAIL = "email", "Email"
    WALLET = "wallet", "Wallet"


class User(AbstractUser):
    """
    Wallet address is stored in `username` (mirrors tboo).
    """
    first_name = None
    last_name = None
    email = models.EmailField(verbose_name="이메일", blank=True)
    social_kind = models.CharField(
        verbose_name="소셜",
        max_length=10,
        choices=SocialKindChoices.choices,
        blank=True,
    )

    is_staff = models.BooleanField(verbose_name="스태프", default=False)
    is_superuser = models.BooleanField(verbose_name="슈퍼유저여부", default=False)
    is_active = models.BooleanField(verbose_name="활성화여부", default=True)
    date_joined = models.DateTimeField(verbose_name="가입일", default=timezone.now)

    # Carbonbelt cumulative counters (denormalized — each Telemetry write
    # bumps these atomically with F() expressions so reads stay cheap).
    points = models.PositiveIntegerField(default=0)
    total_g_co2_saved = models.FloatField(default=0.0)
    total_g_co2_emitted = models.FloatField(default=0.0)  # cloud + local actual
    total_inferences = models.PositiveIntegerField(default=0)
    total_local_inferences = models.PositiveIntegerField(default=0)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "user"
        verbose_name = "유저"
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.username or f"user-{self.pk}"

    def get_token(self):
        return RefreshToken.for_user(self)
