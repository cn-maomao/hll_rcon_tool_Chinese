"""
FastAPI 路由集成到 Django
"""

import json
from functools import lru_cache

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from fastapi import FastAPI
from fastapi.testclient import TestClient

from .native_console import router as native_console_router

# 创建 FastAPI 应用
app = FastAPI()

# 注册路由
app.include_router(native_console_router)


@lru_cache(maxsize=1)
def get_native_console_test_client() -> TestClient:
    """缓存 FastAPI TestClient，避免每次请求重复创建。"""
    return TestClient(app)


@csrf_exempt
@require_http_methods(["POST", "GET"])
def native_console_handler(request):
    """
    处理原生 RCON 控制台的 FastAPI 请求
    """
    client = get_native_console_test_client()
    method = request.method
    path = request.path.replace("/api/", "/")

    if method == "POST":
        try:
            data = json.loads(request.body) if request.body else {}
            response = client.post(path, json=data)
        except json.JSONDecodeError:
            response = client.post(path, data=request.POST.dict())
    else:
        params = dict(request.GET.items())
        response = client.get(path, params=params)

    body = response.json()
    return JsonResponse(body, status=response.status_code, safe=not isinstance(body, list))
