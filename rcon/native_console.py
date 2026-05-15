"""
原生 RCON 控制台服务
提供对游戏服务器原生控制台的访问，支持命令执行、历史记录和自动补全
"""

import logging
import os
from dataclasses import dataclass
from datetime import datetime
from typing import Dict, List, Optional

from rcon.commands import ServerCtl
from rcon.types import ServerInfoType
from rcon.utils import get_server_number

logger = logging.getLogger(__name__)
DEFAULT_SERVER_ID = "default"
MAX_SERVER_COUNT = 10


@dataclass
class CommandHistory:
    """命令历史记录"""

    command: str
    server_id: str
    executed_at: datetime
    output: str
    success: bool
    favorite: bool = False


class NativeConsoleService:
    """原生控制台服务类"""

    def __init__(self):
        self.controllers: Dict[str, ServerCtl] = {}
        self.command_history: List[CommandHistory] = []
        self.max_history = 1000
        self.favorites: set[str] = set()

    def _normalize_server_id(self, server_id: Optional[object] = None) -> str:
        """规范化服务器 ID。"""
        if server_id in (None, "", "all"):
            return DEFAULT_SERVER_ID
        return str(server_id)

    def _resolve_server_env_suffix(self, server_id: Optional[object] = None) -> Optional[str]:
        """根据 server_id 解析环境变量后缀。"""
        normalized_server_id = self._normalize_server_id(server_id)
        if normalized_server_id == DEFAULT_SERVER_ID:
            return ""

        current_server_number = get_server_number()
        if normalized_server_id == current_server_number:
            return ""

        for index in range(2, MAX_SERVER_COUNT + 1):
            configured_server_number = os.getenv(f"SERVER_NUMBER_{index}", str(index)).strip()
            if normalized_server_id == configured_server_number:
                return f"_{index}"

        return None

    def _get_server_info(self, server_id: Optional[object] = None) -> ServerInfoType:
        """获取服务器配置信息。"""
        suffix = self._resolve_server_env_suffix(server_id)
        if suffix is None:
            logger.error("Unknown server id for native console: %s", server_id)
            return {
                "host": None,
                "port": None,
                "password": None,
            }

        return {
            "host": os.getenv(f"HLL_HOST{suffix}"),
            "port": os.getenv(f"HLL_PORT{suffix}"),
            "password": os.getenv(f"HLL_PASSWORD{suffix}"),
        }

    def get_controller(self, server_id: Optional[object] = None) -> Optional[ServerCtl]:
        """获取或创建服务器控制器。"""
        normalized_server_id = self._normalize_server_id(server_id)

        if normalized_server_id not in self.controllers:
            try:
                server_info = self._get_server_info(normalized_server_id)
                if not all(
                    [
                        server_info["host"],
                        server_info["port"],
                        server_info["password"],
                    ]
                ):
                    logger.error("Server configuration incomplete")
                    return None

                ctl = ServerCtl(config=server_info)
                self.controllers[normalized_server_id] = ctl
                logger.info("Created controller for server %s", normalized_server_id)
            except Exception as e:
                logger.error("Failed to create controller for server %s: %s", normalized_server_id, e)
                return None

        return self.controllers[normalized_server_id]

    def _append_history(
        self,
        command: str,
        server_id: Optional[object],
        output: str,
        success: bool,
    ) -> None:
        """追加命令历史并截断长度。"""
        history = CommandHistory(
            command=command,
            server_id=self._normalize_server_id(server_id),
            executed_at=datetime.now(),
            output=output,
            success=success,
            favorite=command in self.favorites,
        )
        self.command_history.append(history)

        if len(self.command_history) > self.max_history:
            self.command_history = self.command_history[-self.max_history :]

    def execute_command(self, command: str, server_id: Optional[object] = None) -> Dict:
        """执行 RCON 命令。"""
        normalized_server_id = self._normalize_server_id(server_id)

        try:
            ctl = self.get_controller(normalized_server_id)
            if not ctl:
                return {
                    "success": False,
                    "error": "无法连接到服务器",
                    "output": "",
                    "server_id": normalized_server_id,
                }

            start_time = datetime.now()
            response = ctl.exchange(command, 2, "")
            execution_time = (datetime.now() - start_time).total_seconds()

            if response.is_ok():
                try:
                    output = response.content_dict.get("result", str(response.content))
                except Exception:
                    output = str(response.content)
            else:
                output = f"Error: {response.status_message}"

            self._append_history(
                command=command,
                server_id=normalized_server_id,
                output=output,
                success=response.is_ok(),
            )

            logger.info("Command executed on server %s: %s (%ss)", normalized_server_id, command, execution_time)

            return {
                "success": response.is_ok(),
                "output": output,
                "execution_time": execution_time,
                "server_id": normalized_server_id,
            }

        except Exception as e:
            logger.error("Command execution failed on server %s: %s", normalized_server_id, e)
            self._append_history(
                command=command,
                server_id=normalized_server_id,
                output=str(e),
                success=False,
            )

            return {
                "success": False,
                "error": str(e),
                "output": "",
                "server_id": normalized_server_id,
            }

    def get_history(
        self,
        server_id: Optional[object] = None,
        limit: int = 50,
        favorites_only: bool = False,
    ) -> List[Dict]:
        """获取命令历史。"""
        history = self.command_history
        normalized_server_id = self._normalize_server_id(server_id)

        if server_id not in (None, "", "all"):
            history = [h for h in history if h.server_id == normalized_server_id]

        if favorites_only:
            history = [h for h in history if h.favorite or h.command in self.favorites]

        history = sorted(history, key=lambda x: x.executed_at, reverse=True)
        history = history[:limit]

        return [
            {
                "command": h.command,
                "server_id": h.server_id,
                "executed_at": h.executed_at.isoformat(),
                "output": h.output,
                "success": h.success,
                "favorite": h.favorite,
            }
            for h in history
        ]

    def toggle_favorite(self, command: str) -> bool:
        """切换命令收藏状态。"""
        if command in self.favorites:
            self.favorites.remove(command)
            is_favorite = False
        else:
            self.favorites.add(command)
            is_favorite = True

        for history in self.command_history:
            if history.command == command:
                history.favorite = is_favorite

        return is_favorite

    def get_command_suggestions(self, prefix: str) -> List[str]:
        """获取命令自动补全建议。"""
        common_commands = [
            "adminlist",
            "admins",
            "ban",
            "banid",
            "bans",
            "broadcast",
            "camera",
            "changeadmin",
            "changemap",
            "checkadmin",
            "clear",
            "connect",
            "currentmap",
            "demo",
            "disconnect",
            "dooverthrow",
            "doswitch",
            "enable",
            "exec",
            "forbid",
            "forbidlist",
            "help",
            "kick",
            "kickid",
            "listplayers",
            "load",
            "lock",
            "login",
            "logout",
            "maplist",
            "maxplayers",
            "message",
            "nextmap",
            "pause",
            "players",
            "reload",
            "removeadmin",
            "restart",
            "save",
            "say",
            "scoreboard",
            "serverinfo",
            "set",
            "setnextmap",
            "show",
            "shutdown",
            "start",
            "status",
            "stop",
            "switch",
            "teleport",
            "time",
            "timeout",
            "try",
            "unban",
            "unbanid",
            "unlock",
            "unpause",
            "version",
            "vote",
            "warn",
            "whisper",
            "write",
        ]

        prefix = prefix.lower().strip()
        if not prefix:
            return common_commands[:20]

        suggestions = [cmd for cmd in common_commands if cmd.startswith(prefix)]
        return suggestions[:20]

    def disconnect(self, server_id: Optional[object] = None) -> bool:
        """断开服务器连接。"""
        normalized_server_id = self._normalize_server_id(server_id)
        if normalized_server_id in self.controllers:
            try:
                ctl = self.controllers[normalized_server_id]
                with ctl.mu:
                    for conn in ctl.conns.values():
                        conn.close()
                    ctl.conns.clear()
                del self.controllers[normalized_server_id]
                logger.info("Disconnected from server %s", normalized_server_id)
                return True
            except Exception as e:
                logger.error("Failed to disconnect from server %s: %s", normalized_server_id, e)
                return False
        return False

    def disconnect_all(self) -> bool:
        """断开所有服务器连接。"""
        server_ids = list(self.controllers.keys())
        success = True
        for server_id in server_ids:
            success = self.disconnect(server_id) and success
        return success


native_console_service = NativeConsoleService()
