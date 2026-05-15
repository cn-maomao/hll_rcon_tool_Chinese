import json
import logging
from copy import deepcopy
from typing import Any

import requests
from django.http import QueryDict
from django.views.decorators.csrf import csrf_exempt

from rcon.utils import ApiKey

from .auth import AUTHORIZATION, api_response, login_required
from .decorators import permission_required, require_http_methods

logger = logging.getLogger("rcon")
SERVER_REQUEST_TIMEOUT = 5


def _fetch_remote_result(
    url: str,
    sessionid: str | None,
    headers: dict[str, str],
) -> Any:
    cookies = dict(sessionid=sessionid) if sessionid else {}
    response = requests.get(
        url,
        timeout=SERVER_REQUEST_TIMEOUT,
        cookies=cookies,
        headers=headers,
    )
    response.raise_for_status()
    payload = response.json()
    if isinstance(payload, dict) and "result" in payload:
        return payload["result"]
    return payload


def _get_remote_server_overview(
    host: str,
    sessionid: str | None,
    headers: dict[str, str],
) -> dict[str, Any] | None:
    api_base = f"http://{host}/api"
    try:
        connection_info = _fetch_remote_result(
            f"{api_base}/get_connection_info",
            sessionid=sessionid,
            headers=headers,
        )
    except requests.exceptions.RequestException as exc:
        logger.warning("Unable to connect with %s/get_connection_info: %s", api_base, exc)
        return None

    if not isinstance(connection_info, dict):
        logger.warning("Unexpected connection info payload from %s: %s", host, connection_info)
        return None

    overview = {
        "host": host,
        "online": False,
        "reachable": True,
        **connection_info,
    }

    try:
        status = _fetch_remote_result(
            f"{api_base}/get_status",
            sessionid=sessionid,
            headers=headers,
        )
    except requests.exceptions.RequestException as exc:
        logger.warning("Unable to connect with %s/get_status: %s", api_base, exc)
        overview["status_error"] = str(exc)
        return overview

    if isinstance(status, dict):
        overview.update(status)
        overview["online"] = True
    else:
        logger.warning("Unexpected status payload from %s: %s", host, status)

    return overview


@login_required()
@permission_required("api.can_view_other_crcon_servers", raise_exception=True)
@csrf_exempt
@require_http_methods(["GET"])
def get_server_list(request):
    api_key = ApiKey()
    keys = api_key.get_all_keys()
    my_key = api_key.get_key()
    sessionid: str | None = request.COOKIES.get("sessionid")

    auth_header: str | None = request.headers.get(AUTHORIZATION)
    headers = {"AUTHORIZATION": auth_header} if auth_header else {}

    logger.debug(keys)
    names = []
    for host, key in keys.items():
        if key == my_key:
            continue
        overview = _get_remote_server_overview(
            host,
            sessionid=sessionid,
            headers=headers,
        )
        if overview:
            names.append(overview)

    return api_response(names, failed=False, command="server_list")


def forward_request(request):
    api_key = ApiKey()
    keys = api_key.get_all_keys()
    my_key = api_key.get_key()

    sessionid: str | None = request.COOKIES.get("sessionid")
    auth_header: str | None = request.headers.get(AUTHORIZATION)
    cookies = {"sessionid": sessionid} if sessionid else {}
    headers = {"AUTHORIZATION": auth_header} if auth_header else {}

    results = []
    for host, key in keys.items():
        if key == my_key:
            continue
        try:
            url = f"http://{host}{request.path}"

            params = dict(request.GET)
            params.pop("forward", None)
            try:
                data = json.loads(request.body)
                data.pop("forward", None)
            except json.JSONDecodeError as e:
                logger.error("JSON parse error %s: %s", request.path, e)
                data = None
            logger.info("Forwarding request: %s %s %s", url, params, data)
            res = requests.post(
                url,
                params=params,
                json=data,
                timeout=5,
                cookies=cookies,
                headers=headers,
            )
            # Automatically retry HttpResponseNotAllowed errors as GET requests
            if res.status_code == 405:
                res = requests.get(
                    url,
                    params=params,
                    json=data,
                    timeout=5,
                    cookies=cookies,
                    headers=headers,
                )

            if res.ok:
                r = {"host": host, "response": res.json()}
                results.append(r)
                logger.info(r)
            else:
                # todo add failure to results
                logger.warning(f"Forwarding to {host} failed %s", res.text)
        except requests.exceptions.RequestException:
            logger.warning(f"Unable to connect with {url=}")

    return results


def forward_command(
    path: str,
    sessionid: str | None,
    auth_header: str | None,
    params: dict[str, Any] | None = None,
    json: dict[str, Any] | QueryDict | None = None,
):
    server_api_key = ApiKey()
    keys = server_api_key.get_all_keys()
    my_key = server_api_key.get_key()
    params = deepcopy(params) or {}
    data = deepcopy(json) or {}
    cookies = {"sessionid": sessionid} if sessionid else {}
    headers = {"AUTHORIZATION": auth_header} if auth_header else {}
    results = []

    if "forwarded" in params or "forwarded" in data:
        logger.debug("The request was already forwarded")
        return []
    if params:
        params.pop("forward", None)
        params["forwarded"] = True
    if data:
        data.pop("forward", None)
        data["forwarded"] = True

    for host, key in keys.items():
        if key == my_key:
            continue
        try:
            url = f"http://{host}{path}"

            logger.info("Forwarding command: %s %s %s", url, params, data)
            res = requests.post(
                url,
                params=params,
                json=data,
                timeout=5,
                cookies=cookies,
                headers=headers,
            )
            # Automatically retry HttpResponseNotAllowed errors as GET requests
            if res.status_code == 405:
                res = requests.get(
                    url,
                    params=params,
                    json=data,
                    timeout=5,
                    cookies=cookies,
                    headers=headers,
                )

            if res.ok:
                r = {"host": host, "response": res.json()}
                results.append(r)
            else:
                # todo add failure to results
                logger.warning(f"Forwarding to {host} failed %s", res.text)
        except requests.exceptions.RequestException as e:
            logger.warning("Unable to connect with %s: %s", host, e)

    return results
