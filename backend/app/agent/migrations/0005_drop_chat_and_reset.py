"""
Pivot cleanup:

  - Drop the legacy `chat_conversation` / `chat_message` tables (the chat
    feature was removed from the mini-app and replaced with a dashboard).
  - Wipe existing Telemetry rows — their cloud_g_co2 / local_g_co2
    columns are gone and the new schema is provider-aware.
  - Zero out the per-user cumulative counters so the dashboard starts
    clean.
"""
from django.db import migrations


SQL_DROP_CHAT = """
DROP TABLE IF EXISTS chat_message;
DROP TABLE IF EXISTS chat_conversation;
"""

SQL_DROP_CHAT_REVERSE = """
-- Recreating the chat tables on rollback isn't useful (the app code is
-- gone). Leave reverse as a no-op so a downgrade succeeds.
SELECT 1;
"""


def wipe_state(apps, schema_editor):
    Telemetry = apps.get_model("agent", "Telemetry")
    User = apps.get_model("user", "User")
    Telemetry.objects.all().delete()
    User.objects.all().update(
        points=0,
        total_g_co2_saved=0.0,
        total_g_co2_emitted=0.0,
        total_inferences=0,
        total_local_inferences=0,
    )


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("agent", "0004_remove_telemetry_cloud_g_co2_and_more"),
        ("user", "0003_user_total_g_co2_emitted_user_total_local_inferences"),
    ]

    operations = [
        migrations.RunSQL(SQL_DROP_CHAT, SQL_DROP_CHAT_REVERSE),
        migrations.RunPython(wipe_state, noop),
    ]
