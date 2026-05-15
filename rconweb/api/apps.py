from django.apps import AppConfig
from rcon.cache_utils import invalidates
from logging import getLogger

logger = getLogger(__name__)


class ApiConfig(AppConfig):
    default_auto_field = "django.db.models.AutoField"
    name = "api"

    def ready(self):
        from rcon.audit import set_registered_mods

        # Can't import from rconweb.api until Django is ready
        from .auth import get_moderators_accounts

        # Invalidate the cache on start up because you can modify Django
        # records while CRCON is offline (through the CLI, etc.)
        with invalidates(get_moderators_accounts):
            try:
                # Register active admin accounts on startup for the ingame/online mods feature
                set_registered_mods(get_moderators_accounts())

            # This doesn't happen in production; only in the test environment
            # when running github actions
            except Exception as e:
                logger.exception(e)
