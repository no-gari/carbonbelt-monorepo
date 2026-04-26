from rest_framework import serializers

from app.agent.models import Activation


class ActivationSerializer(serializers.ModelSerializer):
    is_bound = serializers.BooleanField(read_only=True)
    is_online = serializers.BooleanField(read_only=True)

    class Meta:
        model = Activation
        fields = [
            "code",
            "is_bound",
            "is_online",
            "bound_at",
            "last_seen_at",
        ]
        read_only_fields = fields


class AgentStatusSerializer(serializers.ModelSerializer):
    is_bound = serializers.BooleanField(read_only=True)
    is_online = serializers.BooleanField(read_only=True)

    class Meta:
        model = Activation
        fields = [
            "code",
            "is_bound",
            "is_online",
            "last_seen_at",
        ]
        read_only_fields = fields
