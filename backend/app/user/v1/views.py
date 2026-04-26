from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import MethodNotAllowed
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from app.user.models import User
from app.user.v1.serializers import (
    UserLogoutSerializer,
    UserRefreshSerializer,
    UserSerializer,
)
from app.user.v1.wallet_serializers import UserWalletLoginSerializer


class UserViewSet(
    mixins.RetrieveModelMixin,
    GenericViewSet,
):
    """
    /v1/user/me/                  GET   — current user
    /v1/user/wallet_login/        POST  — SIWE login (returns access+refresh)
    /v1/user/logout/              POST  — logout (auth required)
    /v1/user/refresh/             POST  — refresh access token
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]
    lookup_value_regex = "me"

    def get_object(self):
        if self.kwargs.get("pk") == "me":
            return self.queryset.get(id=self.request.user.id)
        return super().get_object()

    def _create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        raise MethodNotAllowed("PATCH")

    @action(
        methods=["POST"],
        detail=False,
        serializer_class=UserWalletLoginSerializer,
        permission_classes=[],
    )
    def wallet_login(self, request, *args, **kwargs):
        return self._create(request, *args, **kwargs)

    @action(
        methods=["POST"],
        detail=False,
        serializer_class=UserLogoutSerializer,
    )
    def logout(self, request, *args, **kwargs):
        return self._create(request, *args, **kwargs)

    @action(
        methods=["POST"],
        detail=False,
        serializer_class=UserRefreshSerializer,
        permission_classes=[],
    )
    def refresh(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as e:
            raise InvalidToken(e.args[0])
        return Response(serializer.validated_data, status=status.HTTP_200_OK)
