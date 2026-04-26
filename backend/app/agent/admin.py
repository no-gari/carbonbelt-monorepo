from django.contrib import admin

from app.agent.models import Activation


@admin.register(Activation)
class ActivationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "code", "is_bound", "is_online", "last_seen_at", "created_at")
    list_select_related = ("user",)
    search_fields = ("code", "user__username")
    readonly_fields = ("created_at", "updated_at")
