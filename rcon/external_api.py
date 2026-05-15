"""
External HLL Manager API Client
用于与外部 HLL 管理 API 集成，管理 VIP 和 ban 列表
"""
import logging
import os
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger(__name__)


class ExternalApiClient:
    """External HLL Manager API client for VIP and ban management"""

    def __init__(
        self,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
        server_id: Optional[str] = None,
        enabled: Optional[bool] = None,
    ):
        """
        Initialize the external API client

        Args:
            base_url: Base URL of the external API
            api_key: API key for authentication (x-api-key header)
            server_id: Server ID to use for API calls
            enabled: Whether the integration is enabled
        """
        self.enabled = (
            enabled
            if enabled is not None
            else os.getenv("EXTERNAL_API_ENABLED", "false").lower() == "true"
        )
        self.base_url = (base_url or os.getenv("EXTERNAL_API_BASE_URL", "")).rstrip("/")
        self.api_key = api_key or os.getenv("EXTERNAL_API_KEY", "")
        self.server_id = server_id or os.getenv("EXTERNAL_API_SERVER_ID", "1")

        self.session = requests.Session()
        self.session.headers.update(
            {
                "x-api-key": self.api_key,
                "Content-Type": "application/json",
            }
        )

        if not self.enabled:
            logger.info("External API integration is disabled")
        elif not self.base_url:
            logger.warning("External API base URL is not configured")
            self.enabled = False
        else:
            logger.info(
                f"External API client initialized: {self.base_url} (server_id={self.server_id})"
            )

    def _request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        json: Optional[Dict[str, Any]] = None,
        throw_on_error: bool = True,
    ) -> Dict[str, Any]:
        """
        Make a request to the external API

        Args:
            method: HTTP method (GET, POST, PUT, DELETE)
            endpoint: API endpoint path
            params: Query parameters
            json: JSON body
            throw_on_error: Whether to raise exception on error

        Returns:
            API response as dictionary
        """
        if not self.enabled:
            raise RuntimeError("External API integration is not enabled")

        url = f"{self.base_url}{endpoint}"

        try:
            response = self.session.request(
                method=method,
                url=url,
                params=params,
                json=json,
                timeout=30,
            )
            response.raise_for_status()
            data = response.json()

            if not data.get("success", False):
                error_msg = f"API returned success=false: {data}"
                if throw_on_error:
                    raise RuntimeError(error_msg)
                logger.error(error_msg)

            return data

        except requests.exceptions.RequestException as e:
            error_msg = f"External API request failed: {e}"
            if throw_on_error:
                raise RuntimeError(error_msg) from e
            logger.error(error_msg)
            return {"success": False, "error": str(e)}

    # VIP Management Methods

    def get_vips(self, server_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Get VIP list from external API

        Args:
            server_id: Server ID (uses default if not provided)

        Returns:
            List of VIP records
        """
        sid = server_id or self.server_id
        endpoint = f"/api/vips/{sid}"
        result = self._request("GET", endpoint)
        return result.get("result", [])

    def get_player_vip(
        self, player_id: str, server_id: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """
        Get VIP status for a specific player

        Args:
            player_id: Steam ID or Windows Store ID
            server_id: Server ID (uses default if not provided)

        Returns:
            VIP record or None
        """
        sid = server_id or self.server_id
        endpoint = "/api/vip"
        result = self._request(
            "GET", endpoint, params={"server_id": sid, "player_id": player_id}
        )
        return result.get("result") if result.get("success") else None

    def add_vip(
        self,
        player_id: str,
        description: str,
        days: int = 0,
        forever: bool = True,
        added_by: str = "",
        server_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Add a player to VIP list

        Args:
            player_id: Steam ID or Windows Store ID
            description: VIP description/reason
            days: Number of days for VIP (0 for forever)
            forever: Whether VIP is permanent
            added_by: Admin who added the VIP
            server_id: Server ID (uses default if not provided)

        Returns:
            Created VIP record
        """
        sid = server_id or self.server_id
        endpoint = "/api/vip"
        payload = {
            "server_id": sid,
            "player_id": player_id,
            "description": description,
            "day": days,
            "forever": forever,
            "added_by": added_by,
        }
        result = self._request("PUT", endpoint, json=payload)
        return result.get("result", {})

    def remove_vip(
        self,
        player_id: str,
        server_id: Optional[str] = None,
    ) -> bool:
        """
        Remove a player from VIP list

        Args:
            player_id: Steam ID or Windows Store ID
            server_id: Server ID (uses default if not provided)

        Returns:
            True if successful
        """
        sid = server_id or self.server_id
        endpoint = "/api/vip"
        payload = {"server_id": sid, "player_id": player_id}
        result = self._request("DELETE", endpoint, json=payload)
        return result.get("success", False)

    # Ban Management Methods

    def get_bans(self, server_id: Optional[str] = None) -> List[str]:
        """
        Get ban list from external API

        Args:
            server_id: Server ID (uses default if not provided)

        Returns:
            List of banned player IDs
        """
        sid = server_id or self.server_id
        endpoint = f"/api/bans/{sid}"
        result = self._request("GET", endpoint)
        return result.get("result", [])

    def add_ban(
        self,
        player_id: str,
        reason: str,
        hours: int = 0,
        forever: bool = True,
        operator: str = "",
        server_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Add a player to ban list

        Args:
            player_id: Steam ID or Windows Store ID
            reason: Ban reason
            hours: Ban duration in hours (0 for forever)
            forever: Whether ban is permanent
            operator: Admin who issued the ban
            server_id: Server ID (uses default if not provided)

        Returns:
            Result of the ban operation
        """
        sid = server_id or self.server_id
        endpoint = "/api/ban"
        payload = {
            "server_id": sid,
            "player_id": player_id,
            "reason": reason,
            "hours": hours,
            "forever": forever,
            "operator": operator,
        }
        result = self._request("PUT", endpoint, json=payload)
        return result.get("result", {})

    def remove_ban(
        self,
        player_id: str,
        operator: str = "",
        server_id: Optional[str] = None,
    ) -> bool:
        """
        Remove a player from ban list

        Args:
            player_id: Steam ID or Windows Store ID
            operator: Admin who removed the ban
            server_id: Server ID (uses default if not provided)

        Returns:
            True if successful
        """
        sid = server_id or self.server_id
        endpoint = "/api/ban"
        payload = {"server_id": sid, "player_id": player_id, "operator": operator}
        result = self._request("DELETE", endpoint, json=payload)
        return result.get("success", False)

    # Kill Check Management Methods

    def get_kill_check_status(
        self, server_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Get kill check configuration status

        Args:
            server_id: Server ID (uses default if not provided)

        Returns:
            Kill check configuration
        """
        sid = server_id or self.server_id
        endpoint = f"/api/kill-check/{sid}"
        result = self._request("GET", endpoint)
        return result.get("result", {})

    def set_kill_check_config(
        self,
        kill_ban: bool = True,
        max_level: int = 10,
        kill_streak_threshold: int = 20,
        kd_threshold: float = 3.0,
        min_kills_for_kd_check: int = 20,
        server_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Set kill check configuration

        Args:
            kill_ban: Enable kill-based banning
            max_level: Maximum allowed level
            kill_streak_threshold: Maximum kill streak before ban
            kd_threshold: Maximum K/D ratio before ban
            min_kills_for_kd_check: Minimum kills required for K/D check
            server_id: Server ID (uses default if not provided)

        Returns:
            Updated configuration
        """
        sid = server_id or self.server_id
        endpoint = "/api/kill-check"
        payload = {
            "server_id": sid,
            "kill_ban": kill_ban,
            "max_level": max_level,
            "kill_streak_threshold": kill_streak_threshold,
            "kd_threshold": kd_threshold,
            "min_kills_for_kd_check": min_kills_for_kd_check,
        }
        result = self._request("PUT", endpoint, json=payload)
        return result.get("result", {})

    def get_kill_whitelists(
        self, server_id: Optional[str] = None
    ) -> List[str]:
        """
        Get kill check whitelist

        Args:
            server_id: Server ID (uses default if not provided)

        Returns:
            List of whitelisted player IDs
        """
        sid = server_id or self.server_id
        endpoint = f"/api/kill-whitelists/{sid}"
        result = self._request("GET", endpoint)
        return result.get("result", [])

    def add_kill_whitelist(
        self,
        player_id: str,
        operator: str = "",
        server_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Add a player to kill check whitelist

        Args:
            player_id: Steam ID or Windows Store ID
            operator: Admin who added the whitelist
            server_id: Server ID (uses default if not provided)

        Returns:
            Created whitelist record
        """
        sid = server_id or self.server_id
        endpoint = "/api/kill-whitelist"
        payload = {
            "server_id": sid,
            "player_id": player_id,
            "operator": operator,
        }
        result = self._request("PUT", endpoint, json=payload)
        return result.get("result", {})

    def remove_kill_whitelist(
        self,
        player_id: str,
        operator: str = "",
        server_id: Optional[str] = None,
    ) -> bool:
        """
        Remove a player from kill check whitelist

        Args:
            player_id: Steam ID or Windows Store ID
            operator: Admin who removed the whitelist
            server_id: Server ID (uses default if not provided)

        Returns:
            True if successful
        """
        sid = server_id or self.server_id
        endpoint = "/api/kill-whitelist"
        payload = {
            "server_id": sid,
            "player_id": player_id,
            "operator": operator,
        }
        result = self._request("DELETE", endpoint, json=payload)
        return result.get("success", False)

    def ping(self) -> bool:
        """
        Test API connectivity

        Returns:
            True if API is reachable
        """
        try:
            result = self._request("GET", "/ping", throw_on_error=False)
            return result.get("success", False)
        except Exception:
            return False


# Global client instance
_external_api_client: Optional[ExternalApiClient] = None


def get_external_api_client() -> ExternalApiClient:
    """Get or create the global external API client instance"""
    global _external_api_client
    if _external_api_client is None:
        _external_api_client = ExternalApiClient()
    return _external_api_client
