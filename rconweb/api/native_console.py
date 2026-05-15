"""
原生 RCON 控制台 API 端点
"""

import logging
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from rcon.native_console import native_console_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/native_console", tags=["原生控制台"])


class ExecuteCommandRequest(BaseModel):
    """执行命令请求"""

    server_id: Optional[str] = Field(None, description="服务器 ID")
    command: str = Field(..., description="要执行的命令")


class ExecuteCommandResponse(BaseModel):
    """执行命令响应"""

    success: bool
    output: str
    error: Optional[str] = None
    execution_time: Optional[float] = None
    server_id: Optional[str] = None


class CommandHistoryResponse(BaseModel):
    """命令历史响应"""

    command: str
    server_id: str
    executed_at: str
    output: str
    success: bool
    favorite: bool


class ToggleFavoriteRequest(BaseModel):
    """切换收藏请求"""

    command: str = Field(..., description="命令")


class ToggleFavoriteResponse(BaseModel):
    """切换收藏响应"""

    is_favorite: bool


class CommandSuggestionResponse(BaseModel):
    """命令建议响应"""

    suggestions: List[str]


@router.post("/execute", response_model=ExecuteCommandResponse)
def execute_command(request: ExecuteCommandRequest):
    """执行 RCON 命令。"""
    try:
        result = native_console_service.execute_command(
            command=request.command,
            server_id=request.server_id,
        )
        return ExecuteCommandResponse(**result)
    except Exception as e:
        logger.error("Execute command failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history", response_model=List[CommandHistoryResponse])
def get_history(
    server_id: Optional[str] = None,
    limit: int = 50,
    favorites_only: bool = False,
):
    """获取命令历史。"""
    try:
        return native_console_service.get_history(
            server_id=server_id,
            limit=limit,
            favorites_only=favorites_only,
        )
    except Exception as e:
        logger.error("Get history failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/favorite", response_model=ToggleFavoriteResponse)
def toggle_favorite(request: ToggleFavoriteRequest):
    """切换命令收藏状态。"""
    try:
        is_favorite = native_console_service.toggle_favorite(request.command)
        return ToggleFavoriteResponse(is_favorite=is_favorite)
    except Exception as e:
        logger.error("Toggle favorite failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/suggestions", response_model=CommandSuggestionResponse)
def get_suggestions(prefix: str = ""):
    """获取命令自动补全建议。"""
    try:
        suggestions = native_console_service.get_command_suggestions(prefix)
        return CommandSuggestionResponse(suggestions=suggestions)
    except Exception as e:
        logger.error("Get suggestions failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/disconnect")
def disconnect_server(server_id: Optional[str] = None):
    """断开指定服务器连接。"""
    try:
        success = native_console_service.disconnect(server_id)
        return {"success": success, "server_id": None if server_id is None else str(server_id)}
    except Exception as e:
        logger.error("Disconnect failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/disconnect-all")
def disconnect_all():
    """断开所有服务器连接。"""
    try:
        success = native_console_service.disconnect_all()
        return {"success": success, "message": "已断开所有连接"}
    except Exception as e:
        logger.error("Disconnect all failed: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
