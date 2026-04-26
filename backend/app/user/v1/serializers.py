from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    wallet = serializers.SerializerMethodField()

    def get_wallet(self, obj):
        return getattr(obj, "username", None)

    class Meta:
        model = User
        fields = [
            "id",
            "wallet",
            "email",
            "social_kind",
            "date_joined",
        ]
        read_only_fields = fields


class UserLogoutSerializer(serializers.Serializer):
    """
    Pure server-side logout placeholder. JWT is stateless so the frontend
    just discards the cookies; this endpoint exists so the client can call
    it for symmetry / future device-token disconnect logic (mirrors tboo).
    """
    def create(self, validated_data):
        return {}


class UserRefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()
    access_token = serializers.CharField(read_only=True)
    token_class = RefreshToken

    def validate(self, attrs):
        refresh = self.token_class(attrs["refresh_token"])

        data = {"access_token": str(refresh.access_token)}

        if api_settings.ROTATE_REFRESH_TOKENS:
            if api_settings.BLACKLIST_AFTER_ROTATION:
                try:
                    refresh.blacklist()
                except AttributeError:
                    pass

            refresh.set_jti()
            refresh.set_exp()
            refresh.set_iat()

            data["refresh_token"] = str(refresh)

        return data
