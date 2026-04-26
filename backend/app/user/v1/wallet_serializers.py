from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers
from siwe import SiweMessage

from app.user.models import SocialKindChoices

User = get_user_model()


class UserWalletLoginSerializer(serializers.Serializer):
    """
    SIWE-based wallet login (mirrors tboo).

    Frontend (Next.js API route) has already verified the SIWE signature
    via @worldcoin/minikit-js `verifySiweMessage`. Django still parses the
    EIP-4361 message defensively to:
      1) re-check the nonce
      2) enforce an allow-listed chain id
      3) extract the wallet address as the canonical username
    """
    message = serializers.CharField(write_only=True)
    signature = serializers.CharField(write_only=True)
    nonce = serializers.CharField(write_only=True)

    access_token = serializers.CharField(read_only=True)
    refresh_token = serializers.CharField(read_only=True)
    is_registered = serializers.BooleanField(read_only=True)

    def validate(self, attrs):
        message = attrs.get("message")
        nonce = attrs.get("nonce")

        try:
            siwe_message = SiweMessage.from_message(message)

            if siwe_message.nonce != nonce:
                raise serializers.ValidationError({
                    "non_field": ["SIWE nonce 불일치"],
                })

            allowed_chain_id = settings.SIWE_ALLOWED_CHAIN_ID
            if siwe_message.chain_id != allowed_chain_id:
                raise serializers.ValidationError({
                    "non_field": ["허용되지 않은 체인 ID 입니다."],
                })

            attrs["wallet_address"] = siwe_message.address

        except serializers.ValidationError:
            raise
        except Exception as e:
            raise serializers.ValidationError({
                "non_field": [f"SIWE 파싱/검증 실패: {str(e)}"],
            })

        return attrs

    def create(self, validated_data):
        wallet_address = validated_data["wallet_address"]
        username = wallet_address

        with transaction.atomic():
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "email": f"{wallet_address}@worldcoin.org",
                    "social_kind": SocialKindChoices.WALLET,
                },
            )

        refresh = user.get_token()

        return {
            "access_token": str(refresh.access_token),
            "refresh_token": str(refresh),
            "is_registered": created,
        }
