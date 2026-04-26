from django.urls import path

from app.agent.v1.views import (
    ActivationResetView,
    ActivationView,
    AgentStatusView,
    MeStatsView,
)

urlpatterns = [
    path("agent/activation/", ActivationView.as_view(), name="agent-activation"),
    path(
        "agent/activation/reset/",
        ActivationResetView.as_view(),
        name="agent-activation-reset",
    ),
    path("agent/status/", AgentStatusView.as_view(), name="agent-status"),
    path("me/stats/", MeStatsView.as_view(), name="me-stats"),
]
