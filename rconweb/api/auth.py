import csv
import datetime
import json
import logging
import os
import re
from dataclasses import asdict, dataclass
from functools import wraps
from typing import Any, Sequence
from urllib.parse import urlencode

import orjson
import pydantic
import requests
from channels.db import database_sync_to_async
from channels.security.websocket import WebsocketDenier
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import Group, Permission, User
from django.contrib.sessions.backends.db import SessionStore
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.utils import OperationalError, ProgrammingError
from django.db.models.signals import post_delete, post_save
from django.http import HttpResponse, HttpResponseRedirect, QueryDict, parse_cookie
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from rcon.audit import heartbeat, set_registered_mods
from rcon.cache_utils import ttl_cache, invalidates
from rcon.types import DjangoGroup, DjangoPermission, DjangoUserPermissions
from rcon.user_config.rcon_server_settings import (
    RconServerSettingsUserConfig,
    SocialAuthSettings,
)
from rconweb.settings import SECRET_KEY, TAG_VERSION


from .decorators import require_content_type, require_http_methods
from .models import DjangoAPIKey, SocialAccount, SteamPlayer

logger = logging.getLogger("rconweb")

HTTP_AUTHORIZATION_HEADER = "HTTP_AUTHORIZATION"
AUTHORIZATION = "AUTHORIZATION"
BEARER = ("BEARER", "BEARER:")
SUPPORTED_SOCIAL_PROVIDERS = {"qq"}
SOCIAL_PROVIDER_NAMES = {"qq": "QQ"}


def _get_social_settings() -> SocialAuthSettings:
    try:
        return RconServerSettingsUserConfig.load_from_db().social_auth
    except Exception as exc:
        logger.warning("Unable to load social auth settings, using defaults: %s", exc)
        return SocialAuthSettings()


def _qq_login_has_credentials() -> bool:
    return bool(
        os.getenv("QQ_AUTH_APPID", "").strip() and os.getenv("QQ_AUTH_APPKEY", "").strip()
    )


def _is_social_login_enabled(provider: str) -> bool:
    if provider != "qq":
        return False
    settings = _get_social_settings()
    return settings.enabled and _qq_login_has_credentials()


def _assign_default_social_groups(user: User, group_names: Sequence[str]) -> None:
    clean_group_names = [name.strip() for name in group_names if str(name).strip()]
    if not clean_group_names:
        return

    groups = list(Group.objects.filter(name__in=clean_group_names))
    if groups:
        user.groups.add(*groups)

    missing = sorted(set(clean_group_names) - {group.name for group in groups})
    if missing:
        logger.warning(
            "Skipping missing default social auth groups for %s: %s",
            user.username,
            ", ".join(missing),
        )


@csrf_exempt
@require_http_methods(["GET"])
def get_login_options(request):
    settings = _get_social_settings()
    has_credentials = _qq_login_has_credentials()
    return api_response(
        result={
            "social": {
                "qq": {
                    "enabled": bool(settings.enabled and has_credentials),
                    "configured": has_credentials,
                    "auto_create_users": settings.auto_create_users,
                }
            }
        },
        command="get_login_options",
        failed=False,
    )


def _normalize_next_path(path: str | None) -> str:
    if not path:
        return "/"
    path = str(path).strip()
    if not path.startswith("/") or path.startswith("//"):
        return "/"
    if path.startswith("/api/") or path.startswith("/accounts/"):
        return "/"
    return path


def _social_redirect_to_login(next_path: str, message: str) -> HttpResponseRedirect:
    params = urlencode({"from": next_path, "social_error": message})
    return HttpResponseRedirect(f"/login?{params}")


def _get_social_base_url(request) -> str:
    configured = (
        os.getenv("SOCIAL_AUTH_BASE_URL")
        or os.getenv("PUBLIC_BASE_URL")
        or os.getenv("RCONWEB_EXTERNAL_ADDRESS")
    )
    if configured:
        configured = configured.strip().rstrip("/")
        if configured.startswith(("http://", "https://")):
            return configured
        return f"{request.scheme}://{configured}"
    return request.build_absolute_uri("/").rstrip("/")


def _get_social_provider(request) -> str:
    provider = (
        request.GET.get("provider")
        or request.GET.get("type")
        or os.getenv("QQ_AUTH_PROVIDER")
        or "qq"
    )
    return provider.strip().lower()


def _get_social_credentials() -> tuple[str, str, str]:
    appid = os.getenv("QQ_AUTH_APPID", "").strip()
    appkey = os.getenv("QQ_AUTH_APPKEY", "").strip()
    api_base = (os.getenv("QQ_AUTH_API_BASE") or "https://auth.cdn1.vip").strip().rstrip(
        "/"
    )
    if not appid or not appkey:
        raise PermissionDenied("QQ social login is not configured")
    return appid, appkey, api_base


def _make_social_callback_url(request, provider: str, next_path: str) -> str:
    base_url = _get_social_base_url(request)
    callback_path = reverse("social_callback")
    params = urlencode({"provider": provider, "from": next_path})
    return f"{base_url}{callback_path}?{params}"


def _build_social_username(provider: str, social_uid: str) -> str:
    base = re.sub(r"[^0-9A-Za-z_]+", "_", f"{provider}_{social_uid}").strip("_")
    base = (base or f"{provider}_user")[:150]
    candidate = base
    suffix = 1
    while User.objects.filter(username=candidate).exists():
        suffix_text = f"_{suffix}"
        candidate = f"{base[:150 - len(suffix_text)]}{suffix_text}"
        suffix += 1
    return candidate


def _fetch_social_json(api_base: str, params: dict[str, Any]) -> dict[str, Any]:
    response = requests.get(
        f"{api_base}/connect.php",
        params=params,
        timeout=15,
        headers={"Accept": "application/json"},
    )
    response.raise_for_status()
    return response.json()


def update_mods(sender, instance, **kwargs):
    """Update registered admin player IDs when User/SteamPlayer models are changed"""
    with invalidates(get_moderators_accounts):
        set_registered_mods(get_moderators_accounts())


post_save.connect(update_mods, sender=User)
post_delete.connect(update_mods, sender=User)
post_save.connect(update_mods, sender=SteamPlayer)
post_delete.connect(update_mods, sender=SteamPlayer)


@database_sync_to_async
def get_user(api_key) -> User:
    user = DjangoAPIKey.objects.get(api_key=api_key)
    return user.user


@database_sync_to_async
def has_perms(scope, perms: tuple[str, ...]) -> bool:
    return scope["user"].has_perms(perms)


class APITokenAuthMiddleware:
    def __init__(self, app, perms: str | Sequence[str]) -> None:
        self.app = app
        if isinstance(perms, str):
            self.perms = (perms,)
        else:
            self.perms = tuple(perms)

    async def __call__(self, scope, receive, send):
        ENDPOINT = scope["path"]
        logger.info("Incoming websocket connection on %s", ENDPOINT)

        headers = dict(scope["headers"])
        headers = {k.decode(): v.decode() for k, v in headers.items()}

        # Extract any cookies
        raw_cookies = headers.get("cookies")
        if raw_cookies:
            cookies = parse_cookie(raw_cookies)
        else:
            cookies = {}

        # Try to authenticate the user if they include a sessionid cookie
        session_id = cookies.get("sessionid")
        if session_id:
            session = SessionStore(session_id)
            await database_sync_to_async(session.load)()
            user_id = await database_sync_to_async(session.get)("_auth_user_id")
            try:
                user = await database_sync_to_async(User.objects.get)(pk=user_id)
            except User.DoesNotExist:
                logger.error(
                    "Could not find a Django User account with user_id=%s", user_id
                )
                user = None
            scope["user"] = user
        # Otherwise try to use their API key
        else:
            try:
                header_name, raw_api_key = headers.get("authorization", "").split(
                    maxsplit=1
                )
                if not header_name.upper().strip() in BEARER:
                    raw_api_key = None
            except (KeyError, ValueError):
                raw_api_key = None
                logger.info(f"Couldn't parse API key {raw_api_key=}")

            try:
                # If we don't include the salt, the hasher generates its own
                # and it will generate different hashed values every time
                hashed_api_key = make_password(raw_api_key, salt=SECRET_KEY)

                # Retrieve the user to use the normal authentication system
                # to include their permissions
                scope["user"] = await get_user(hashed_api_key)
            except DjangoAPIKey.DoesNotExist:
                scope["user"] = None
                logger.info(
                    "API key not associated with a user, denying connection to %s",
                    ENDPOINT,
                )
                denier = WebsocketDenier()
                return await denier(scope, receive, send)

        if not await has_perms(scope, self.perms):
            logger.warning(
                "User %s does not have permission to view %s", scope["user"], ENDPOINT
            )
            denier = WebsocketDenier()
            return await denier(scope, receive, send)

        return await self.app(scope, receive, send)


@dataclass
class RconResponse:
    result: Any = None
    command: str = None
    arguments: dict = None
    failed: bool = True
    error: str = None
    forwards_results: Any = None
    version: str | None = None

    def to_dict(self):
        # asdict() cannot convert a Django QueryDict properly
        if isinstance(self.arguments, QueryDict):
            self.arguments = self.arguments.dict()
        return asdict(self)


class RconJsonResponse(HttpResponse):
    """Similar to JsonResponse but use orjson for speed + automatically serialize pydantic objects"""

    @staticmethod
    def _orjson_dump_pydantic(o):
        if isinstance(o, pydantic.BaseModel):
            return o.model_dump()
        elif isinstance(o, datetime.timedelta):
            return o.total_seconds()
        elif isinstance(o, set):
            return [val for val in sorted(o)]
        else:
            raise ValueError(f"Cannot serialize {o}, {type(o)} to JSON")

    def __init__(self, data, **kwargs):
        data = orjson.dumps(
            data,
            default=RconJsonResponse._orjson_dump_pydantic,
            option=orjson.OPT_NON_STR_KEYS,
        )
        kwargs.setdefault("content_type", "application/json")
        super().__init__(content=data, **kwargs)


def api_response(*args, **kwargs):
    status_code = kwargs.pop("status_code", 200)
    return RconJsonResponse(
        RconResponse(version=TAG_VERSION, *args, **kwargs).to_dict(), status=status_code
    )


def api_csv_response(content, name, header):
    # TODO Probably want to put command name, etc. in this like the other
    # RCON response methods
    response = HttpResponse(
        content_type="text/csv",
    )
    response["Content-Disposition"] = 'attachment; filename="%s"' % name

    writer = csv.DictWriter(response, fieldnames=header, dialect="excel")
    writer.writerow({k: k for k in header})
    writer.writerows(content)

    return response


@csrf_exempt
@require_http_methods(["POST"])
@require_content_type()
def do_login(request):
    try:
        data = json.loads(request.body)
    except json.JSONDecodeError:
        logger.debug("Login attempt without data")
        raise PermissionDenied("No data")

    name = data.get("username")
    password = data.get("password")
    try:
        user = authenticate(request, username=name, password=password)
        if user is not None:
            login(request, user)
            logger.info("Successful login: %s", name)
            return api_response(
                result=True, command="login", arguments=name, failed=False
            )
        else:
            logger.warning("Failed login attempt %s", name)
            raise PermissionDenied("Invalid login")
    except PermissionDenied:
        logger.warning("Failed login attempt %s", name)
        return api_response(command="login", arguments=name, status_code=401)

@csrf_exempt
@require_http_methods(["GET"])
def social_login_start(request):
    next_path = _normalize_next_path(request.GET.get("from"))
    provider = _get_social_provider(request)
    if provider not in SUPPORTED_SOCIAL_PROVIDERS:
        return _social_redirect_to_login(next_path, f"Unsupported provider: {provider}")
    if not _is_social_login_enabled(provider):
        provider_name = SOCIAL_PROVIDER_NAMES.get(provider, provider.upper())
        return _social_redirect_to_login(
            next_path, f"{provider_name} login is currently disabled"
        )

    try:
        appid, appkey, api_base = _get_social_credentials()
        payload = _fetch_social_json(
            api_base,
            {
                "act": "login",
                "appid": appid,
                "appkey": appkey,
                "type": provider,
                "redirect_uri": _make_social_callback_url(request, provider, next_path),
            },
        )
        if payload.get("code") != 0 or not payload.get("url"):
            raise ValueError(payload.get("msg") or "Unable to create social login URL")
        return HttpResponseRedirect(payload["url"])
    except Exception as exc:
        logger.exception("Unable to start %s social login", provider)
        provider_name = SOCIAL_PROVIDER_NAMES.get(provider, provider.upper())
        return _social_redirect_to_login(next_path, f"{provider_name} login failed: {exc}")


@csrf_exempt
@require_http_methods(["GET"])
def social_login_callback(request):
    next_path = _normalize_next_path(request.GET.get("from"))
    provider = _get_social_provider(request)
    auth_code = (request.GET.get("code") or "").strip()
    if provider not in SUPPORTED_SOCIAL_PROVIDERS:
        return _social_redirect_to_login(next_path, f"Unsupported provider: {provider}")
    if not _is_social_login_enabled(provider):
        provider_name = SOCIAL_PROVIDER_NAMES.get(provider, provider.upper())
        return _social_redirect_to_login(
            next_path, f"{provider_name} login is currently disabled"
        )
    if not auth_code:
        return _social_redirect_to_login(next_path, "Missing social login code")

    try:
        social_settings = _get_social_settings()
        appid, appkey, api_base = _get_social_credentials()
        payload = _fetch_social_json(
            api_base,
            {
                "act": "callback",
                "appid": appid,
                "appkey": appkey,
                "type": provider,
                "code": auth_code,
            },
        )
        if payload.get("code") != 0:
            raise ValueError(payload.get("msg") or "Social login callback failed")

        social_uid = str(payload.get("social_uid") or "").strip()
        if not social_uid:
            raise ValueError("Missing social UID")
        allowed_uids = {
            uid.strip() for uid in social_settings.allowed_uids if str(uid).strip()
        }
        if allowed_uids and social_uid not in allowed_uids:
            raise PermissionDenied("This QQ account is not allowed to sign in")

        nickname = str(payload.get("nickname") or "").strip()
        raw_ip = str(payload.get("ip") or "").strip()

        with transaction.atomic():
            social_account = (
                SocialAccount.objects.select_related("user")
                .filter(provider=provider, social_uid=social_uid)
                .first()
            )
            if social_account is None:
                if not social_settings.auto_create_users:
                    raise PermissionDenied(
                        "QQ auto registration is disabled. Please contact an administrator."
                    )
                user = User.objects.create(
                    username=_build_social_username(provider, social_uid),
                    first_name=nickname[:150],
                    is_active=True,
                )
                user.set_unusable_password()
                user.save(update_fields=["password"])
                _assign_default_social_groups(user, social_settings.default_groups)
                social_account = SocialAccount.objects.create(
                    user=user, provider=provider, social_uid=social_uid
                )
            else:
                user = social_account.user
            if not user.is_active:
                raise PermissionDenied("This account has been disabled")

            social_account.access_token = str(payload.get("access_token") or "").strip()
            social_account.raw_profile = payload
            social_account.last_login_at = timezone.now()
            if social_settings.sync_profile_on_login:
                social_account.nickname = nickname[:150]
                social_account.avatar_url = str(payload.get("faceimg") or "").strip()
                social_account.location = str(payload.get("location") or "").strip()[:150]
                social_account.gender = str(payload.get("gender") or "").strip()[:32]
            if raw_ip:
                try:
                    social_account.ip = raw_ip
                except ValueError:
                    social_account.ip = None
            social_account.save()

            if (
                social_settings.sync_profile_on_login
                and nickname
                and user.first_name != nickname[:150]
            ):
                user.first_name = nickname[:150]
                user.save(update_fields=["first_name"])

        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        logger.info("Successful social login: %s (%s)", user.username, provider)
        return HttpResponseRedirect(next_path)
    except Exception as exc:
        logger.exception("Unable to complete %s social login", provider)
        provider_name = SOCIAL_PROVIDER_NAMES.get(provider, provider.upper())
        return _social_redirect_to_login(next_path, f"{provider_name} login failed: {exc}")


@ttl_cache(60 * 60, cache_falsy=False)
def get_moderators_accounts() -> list[tuple[str, str]]:
    """Return all active Django accounts associated with a player ID"""
    try:
        return [
            (u.user.username, u.steam_id_64)
            for u in SteamPlayer.objects.all()
            if u.user.is_active
        ]
    except (ProgrammingError, OperationalError) as exc:
        logger.warning("Unable to load moderators accounts during startup: %s", exc)
        return []


@csrf_exempt
@require_http_methods(["GET"])
def is_logged_in(request):
    is_auth = request.user.is_authenticated
    if is_auth:
        try:
            player_id = None
            try:
                player_id = request.user.steamplayer.steam_id_64
            except:
                logger.warning("%s's player ID is not set", request.user.username)
            try:
                heartbeat(request.user.username, player_id)
            except:
                logger.exception("Unable to register mods")
        except:
            logger.exception("Can't record heartbeat")

    res = dict(authenticated=is_auth)
    return api_response(result=res, command="is_logged_in", failed=False)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def do_logout(request):
    logout(request)
    return api_response(result=True, command="logout", failed=False)


def check_api_key(request):
    # Extract the header and bearer key if present, otherwise fall back on
    # requiring the user to be logged in
    try:
        header_name, raw_api_key = request.META[HTTP_AUTHORIZATION_HEADER].split(
            maxsplit=1
        )
        if not header_name.upper().strip() in BEARER:
            raw_api_key = None
    except (KeyError, ValueError):
        raw_api_key = None

    try:
        # If we don't include the salt, the hasher generates its own
        # and it will generate different hashed values every time
        hashed_api_key = make_password(raw_api_key, salt=SECRET_KEY.replace("$", ""))
        api_key_model = DjangoAPIKey.objects.get(api_key=hashed_api_key)

        # Retrieve the user to use the normal authentication system
        # to include their permissions
        request.user = api_key_model.user
    except DjangoAPIKey.DoesNotExist:
        pass


def login_required():
    """Flag this endpoint as one that requires the user
    to be logged in.
    """

    def decorator(func):
        @wraps(func)
        def wrapper(request, *args, **kwargs):
            # Check if API-Key is used
            check_api_key(request)

            if not request.user.is_authenticated:
                return api_response(
                    command=request.path,
                    error="You must be logged in to use this",
                    failed=True,
                    status_code=401,
                )

            try:
                return func(request, *args, **kwargs)
            except PermissionDenied as e:
                return api_response(
                    command=request.path,
                    error="You do not have the required permissions to use this",
                    failed=True,
                    status_code=403,
                )
            except Exception as e:
                logger.exception("Unexpected error in %s", func.__name__)
                return api_response(
                    command=request.path, error=repr(e), failed=True, status_code=500
                )

        return wrapper

    return decorator


def staff_required(request):
    if request.user.is_authenticated and request.user.is_staff:
        return True
    return False


def stats_login_required(func):
    config = RconServerSettingsUserConfig.load_from_db()

    if not config.lock_stats_api:
        return func

    @wraps(func)
    def wrapper(request, *args, **kwargs):
        # Check if API-Key is used
        check_api_key(request)

        if not request.user.is_authenticated:
            return api_response(
                command=request.path,
                error="You must be logged in to use this",
                failed=True,
                status_code=401,
            )
        try:
            return func(request, *args, **kwargs)
        except Exception as e:
            logger.exception("Unexpected error in %s", func.__name__)
            return api_response(
                command=request.path, error=repr(e), failed=True, status_code=500
            )

    return wrapper


@csrf_exempt
@login_required()
@require_http_methods(["GET"])
def get_own_user_permissions(request):
    command_name = "get_own_user_permissions"

    unique_permissions: set[tuple[str, str]] = set()
    trimmed_groups: list[DjangoGroup] = []

    permissions = Permission.objects.filter(user=request.user)
    for p in permissions.values():
        unique_permissions.add((p["codename"], p["name"]))

    groups = Group.objects.filter(user=request.user)
    for g in groups:
        trimmed_groups.append({"name": g.name})
        for p in g.permissions.values():
            unique_permissions.add((p["codename"], p["name"]))

    trimmed_permissions: list[DjangoPermission] = [
        {
            "permission": permission,
            "description": description,
        }
        for permission, description in unique_permissions
    ]
    try:
        player_id = request.user.steamplayer.steam_id_64
    except SteamPlayer.DoesNotExist as e:
        logger.info(f"{request.user} does not have a player ID set on the admin site")
        player_id = None

    result: DjangoUserPermissions = {
        "is_superuser": request.user.is_superuser,
        "user_name": request.user.get_username(),
        "player_id": player_id,
        "permissions": trimmed_permissions,
        "groups": trimmed_groups,
    }

    return api_response(
        command=command_name,
        result=result,
        failed=False,
    )
