# RCON 原生控制台功能实现总结

## 实现日期
2025 年 1 月

## 功能概述
实现了完整的 RCON 原生控制台功能，允许通过 Web API 直接发送任何游戏服务器支持的 RCON 命令。

## 实现内容

### 1. 核心 API 方法

**文件**: [`rcon/api_commands.py`](../rcon/api_commands.py)

新增 `send_rcon_command` 方法到 `RconAPI` 类：

```python
def send_rcon_command(
    self, 
    command: str, 
    arguments: dict | str = "",
    by: str = "Console"
) -> dict[str, Any]
```

**功能**:
- 支持所有游戏服务器 RCON 命令
- 完整的错误处理
- 审计日志记录
- 灵活的参数支持（字典或字符串）

### 2. Web API 端点更新

**文件**: [`rconweb/api/views.py`](../rconweb/api/views.py)

更新了 `run_raw_command` 函数：

**改进**:
- 使用新的 `send_rcon_command` 方法
- 更好的错误处理
- JSON 格式响应
- 支持 `arguments` 参数
- 记录执行者信息

**请求格式**:
```json
{
  "command": "命令名称",
  "arguments": "命令参数"
}
```

**响应格式**:
```json
{
  "failed": false,
  "result": "执行结果",
  "error": null
}
```

### 3. 文档

#### 3.1 API 使用文档
**文件**: [`doc/RCON_NATIVE_CONSOLE_API.md`](../doc/RCON_NATIVE_CONSOLE_API.md)

包含:
- API 端点说明
- 使用示例（curl、Python）
- 常用命令参考
- 错误处理
- 安全建议

#### 3.2 测试脚本
**文件**: [`test_rcon_command.py`](../test_rcon_command.py)

功能:
- 测试常用 RCON 命令
- 验证 API 功能
- 示例代码参考

#### 3.3 README 更新
**文件**: [`README.md`](../README.md)

更新内容:
- 标记原生 RCON 控制台为已实现功能
- 功能特性说明
- 链接到详细文档

## 技术细节

### 命令执行流程

```
用户请求 → Web API → RconAPI.send_rcon_command → Rcon 客户端 → 游戏服务器
    ↓                                              ↓
审计日志 ←-------------------------------------- 响应
    ↓
返回结果
```

### 错误处理

1. **命令验证**: 检查命令名称是否为空
2. **参数验证**: 支持字典和字符串两种参数格式
3. **异常捕获**: 
   - `HLLCommandFailedError`: 游戏服务器返回错误
   - `Exception`: 内部错误
4. **响应格式**: 统一的 JSON 响应格式

### 审计日志

所有命令执行都会记录：
- 执行者 (`by` 参数)
- 命令名称
- 命令参数
- 执行结果
- 时间戳

## 使用示例

### 1. 通过 API 发送消息

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "Say",
    "arguments": "【系统消息】服务器维护通知"
  }'
```

### 2. Python 代码调用

```python
from rcon.api_commands import get_rcon_api

rcon_api = get_rcon_api()

result = rcon_api.send_rcon_command(
    command="KickPlayer",
    arguments="123",
    by="管理员"
)

if result['success']:
    print("踢出成功")
else:
    print(f"踢出失败：{result['error']}")
```

### 3. 运行测试脚本

```bash
python test_rcon_command.py
```

## 支持的命令

理论上支持所有游戏服务器支持的 RCON 命令，包括但不限于：

### 玩家管理
- `KickPlayer` - 踢出玩家
- `BanPlayer` - 封禁玩家
- `PunishPlayer` - 惩罚玩家
- `MessagePlayer` - 私信玩家
- `SwitchPlayer` - 切换队伍

### 服务器管理
- `GetServerInformation` - 获取服务器信息
- `GetPlayerIds` - 获取玩家列表
- `ChangeMap` - 更换地图
- `Say` - 全服消息
- `SetNextMap` - 设置下一张地图

### VIP 管理
- `AddVIP` - 添加 VIP
- `RemoveVIP` - 移除 VIP
- `GetVIPs` - 获取 VIP 列表

完整命令列表参考游戏服务器文档。

## 权限控制

**权限名称**: `api.can_run_raw_commands`

**默认角色**:
- 管理员：✅ 有权限
- 普通用户：❌ 无权限

**配置方法**:
在管理面板中为用户或角色授予 `api.can_run_raw_commands` 权限。

## 安全考虑

1. **权限限制**: 只信任的管理员才能使用
2. **审计日志**: 所有操作都有记录
3. **参数验证**: 防止注入攻击
4. **错误处理**: 不暴露敏感信息

## 测试验证

### 单元测试

运行测试脚本验证基本功能：

```bash
python test_rcon_command.py
```

### 手动测试

1. 启动服务器
2. 登录管理面板
3. 使用 API 测试工具（如 Postman）发送请求
4. 验证命令执行结果
5. 检查审计日志

## 已知限制

1. **命令格式**: 需要遵循游戏服务器的命令格式
2. **参数类型**: 某些命令可能需要特定格式的参数
3. **速率限制**: 避免短时间内发送大量命令
4. **连接状态**: 需要 RCON 连接正常

## 未来改进

1. **命令自动补全**: 在 UI 中提供命令提示
2. **参数验证**: 更智能的参数格式检查
3. **命令历史**: 记录常用命令
4. **批量操作**: 支持批量执行命令
5. **命令模板**: 预定义常用命令模板

## 相关文件

- [`rcon/api_commands.py`](../rcon/api_commands.py) - 核心 API 实现
- [`rconweb/api/views.py`](../rconweb/api/views.py) - Web API 端点
- [`doc/RCON_NATIVE_CONSOLE_API.md`](../doc/RCON_NATIVE_CONSOLE_API.md) - API 使用文档
- [`test_rcon_command.py`](../test_rcon_command.py) - 测试脚本
- [`README.md`](../README.md) - 项目说明

## 参考资料

- [CRCON 官方文档](https://github.com/deidei/crcon)
- [游戏服务器 RCON 命令参考](https://squad.gamepedia.com/Server_Configuration#RCON_Commands)
- [实施计划](./IMPLEMENTATION_PLAN.md)

## 总结

RCON 原生控制台功能已成功实现，提供了灵活强大的游戏服务器管理能力。通过 Web API 可以直接发送任何 RCON 命令，无需等待特定功能被实现。完整的错误处理和审计日志确保了使用的安全性和可追溯性。
