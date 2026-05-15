"""
External HLL Manager API endpoints for rconweb
提供外部 HLL 管理 API 的 HTTP 接口
"""
import logging

from django.http import HttpRequest
from django.views.decorators.csrf import csrf_exempt

from rcon.external_api import get_external_api_client

from .auth import api_response, login_required
from .decorators import permission_required, require_http_methods

logger = logging.getLogger("rconweb")


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def test_external_api(request: HttpRequest):
    """Test connectivity to external HLL Manager API"""
    try:
        client = get_external_api_client()
        is_connected = client.ping()
        return api_response(
            result={
                "connected": is_connected,
                "enabled": client.enabled,
                "base_url": client.base_url,
                "server_id": client.server_id,
            },
            failed=False,
            error=None if is_connected else "Failed to connect to external API",
        )
    except Exception as e:
        logger.exception("Error testing external API connection")
        client = get_external_api_client()
        return api_response(
            result={
                "connected": False,
                "enabled": client.enabled,
                "base_url": client.base_url,
                "server_id": client.server_id,
            },
            failed=False,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def get_external_vips(request: HttpRequest):
    """Get VIP list from external API"""
    try:
        client = get_external_api_client()
        vips = client.get_vips()
        return api_response(
            result=vips,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error getting external VIPs")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def get_external_player_vip(request: HttpRequest):
    """Get VIP status for a specific player from external API"""
    player_id = request.GET.get("player_id")
    if not player_id:
        return api_response(
            result=None,
            failed=True,
            error="player_id parameter is required",
        )

    try:
        client = get_external_api_client()
        vip = client.get_player_vip(player_id)
        return api_response(
            result=vip,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error getting external player VIP")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["PUT"])
def add_external_vip(request: HttpRequest):
    """Add a player to VIP list via external API"""
    from .utils import _get_data

    data = _get_data(request)
    required_fields = ["player_id", "description"]
    for field in required_fields:
        if not data.get(field):
            return api_response(
                result=None,
                failed=True,
                error=f"{field} is required",
            )

    try:
        client = get_external_api_client()
        result = client.add_vip(
            player_id=data["player_id"],
            description=data.get("description", ""),
            days=data.get("days", 0),
            forever=data.get("forever", True),
            added_by=data.get("added_by", request.user.username if hasattr(request, "user") else ""),
        )
        return api_response(
            result=result,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error adding external VIP")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["DELETE"])
def remove_external_vip(request: HttpRequest):
    """Remove a player from VIP list via external API"""
    from .utils import _get_data

    data = _get_data(request)
    player_id = data.get("player_id")
    if not player_id:
        return api_response(
            result=None,
            failed=True,
            error="player_id is required",
        )

    try:
        client = get_external_api_client()
        success = client.remove_vip(player_id)
        return api_response(
            result={"success": success},
            failed=not success,
            error=None if success else "Failed to remove VIP",
        )
    except Exception as e:
        logger.exception("Error removing external VIP")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def get_external_bans(request: HttpRequest):
    """Get ban list from external API"""
    try:
        client = get_external_api_client()
        bans = client.get_bans()
        return api_response(
            result=bans,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error getting external bans")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["PUT"])
def add_external_ban(request: HttpRequest):
    """Add a player to ban list via external API"""
    from .utils import _get_data

    data = _get_data(request)
    required_fields = ["player_id", "reason"]
    for field in required_fields:
        if not data.get(field):
            return api_response(
                result=None,
                failed=True,
                error=f"{field} is required",
            )

    try:
        client = get_external_api_client()
        result = client.add_ban(
            player_id=data["player_id"],
            reason=data.get("reason", ""),
            hours=data.get("hours", 0),
            forever=data.get("forever", True),
            operator=data.get("operator", request.user.username if hasattr(request, "user") else ""),
        )
        return api_response(
            result=result,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error adding external ban")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["DELETE"])
def remove_external_ban(request: HttpRequest):
    """Remove a player from ban list via external API"""
    from .utils import _get_data

    data = _get_data(request)
    player_id = data.get("player_id")
    if not player_id:
        return api_response(
            result=None,
            failed=True,
            error="player_id is required",
        )

    try:
        client = get_external_api_client()
        success = client.remove_ban(
            player_id=player_id,
            operator=data.get("operator", request.user.username if hasattr(request, "user") else ""),
        )
        return api_response(
            result={"success": success},
            failed=not success,
            error=None if success else "Failed to remove ban",
        )
    except Exception as e:
        logger.exception("Error removing external ban")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def get_external_kill_check_config(request: HttpRequest):
    """Get kill check configuration from external API"""
    try:
        client = get_external_api_client()
        config = client.get_kill_check_status()
        return api_response(
            result=config,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error getting external kill check config")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["PUT"])
def set_external_kill_check_config(request: HttpRequest):
    """Set kill check configuration via external API"""
    from .utils import _get_data

    data = _get_data(request)

    try:
        client = get_external_api_client()
        result = client.set_kill_check_config(
            kill_ban=data.get("kill_ban", True),
            max_level=data.get("max_level", 10),
            kill_streak_threshold=data.get("kill_streak_threshold", 20),
            kd_threshold=data.get("kd_threshold", 3.0),
            min_kills_for_kd_check=data.get("min_kills_for_kd_check", 20),
        )
        return api_response(
            result=result,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error setting external kill check config")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["GET"])
def get_external_kill_whitelists(request: HttpRequest):
    """Get kill check whitelist from external API"""
    try:
        client = get_external_api_client()
        whitelists = client.get_kill_whitelists()
        return api_response(
            result=whitelists,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error getting external kill whitelists")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["PUT"])
def add_external_kill_whitelist(request: HttpRequest):
    """Add a player to kill check whitelist via external API"""
    from .utils import _get_data

    data = _get_data(request)
    player_id = data.get("player_id")
    if not player_id:
        return api_response(
            result=None,
            failed=True,
            error="player_id is required",
        )

    try:
        client = get_external_api_client()
        result = client.add_kill_whitelist(
            player_id=player_id,
            operator=data.get("operator", request.user.username if hasattr(request, "user") else ""),
        )
        return api_response(
            result=result,
            failed=False,
            error=None,
        )
    except Exception as e:
        logger.exception("Error adding external kill whitelist")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )


@csrf_exempt
@login_required()
@permission_required("api.can_manage_external_api", raise_exception=True)
@require_http_methods(["DELETE"])
def remove_external_kill_whitelist(request: HttpRequest):
    """Remove a player from kill check whitelist via external API"""
    from .utils import _get_data

    data = _get_data(request)
    player_id = data.get("player_id")
    if not player_id:
        return api_response(
            result=None,
            failed=True,
            error="player_id is required",
        )

    try:
        client = get_external_api_client()
        success = client.remove_kill_whitelist(
            player_id=player_id,
            operator=data.get("operator", request.user.username if hasattr(request, "user") else ""),
        )
        return api_response(
            result={"success": success},
            failed=not success,
            error=None if success else "Failed to remove kill whitelist",
        )
    except Exception as e:
        logger.exception("Error removing external kill whitelist")
        return api_response(
            result=None,
            failed=True,
            error=str(e),
        )
