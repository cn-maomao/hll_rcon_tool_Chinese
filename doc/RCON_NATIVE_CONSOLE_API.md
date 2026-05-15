# RCON 原生控制台 API 使用说明

## 概述

原生 RCON 控制台功能允许你通过 Web API 直接发送任何游戏服务器支持的 RCON 命令。这提供了最大的灵活性，无需等待特定功能被实现为 API 端点。

## API 端点

### 运行原始 RCON 命令

**端点**: `/api/run_raw_command`

**方法**: `GET`, `POST`

**权限**: `api.can_run_raw_commands`

**请求参数**:

```json
{
  "command": "命令名称",
  "arguments": "命令参数（可选）"
}
```

**响应格式**:

```json
{
  "failed": false,
  "result": "命令执行结果",
  "error": null
}
```

或失败时：

```json
{
  "failed": true,
  "result": null,
  "error": "错误信息"
}
```

## 使用示例

### 1. 获取服务器信息

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "GetServerInformation",
    "arguments": ""
  }'
```

**响应**:

```json
{
  "failed": false,
  "result": {
    "serverName": "My Server",
    "maxPlayers": 100,
    "currentPlayers": 45
  },
  "error": null
}
```

### 2. 获取玩家列表

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "GetPlayerIds",
    "arguments": ""
  }'
```

**响应**:

```json
{
  "failed": false,
  "result": {
    "playerIds": [
      {"iD": "1", "name": "Player1"},
      {"iD": "2", "name": "Player2"}
    ]
  },
  "error": null
}
```

### 3. 发送全服消息

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "Say",
    "arguments": "【系统消息】服务器将在 5 分钟后重启"
  }'
```

### 4. 踢出玩家

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "KickPlayer",
    "arguments": "123"
  }'
```

### 5. 封禁玩家

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "BanPlayer",
    "arguments": "123 3600 作弊"
  }'
```

### 6. 惩罚玩家

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "PunishPlayer",
    "arguments": "123"
  }'
```

### 7. 切换玩家队伍

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "SwitchPlayer",
    "arguments": "123 1"
  }'
```

### 8. 更换地图

```bash
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "command": "ChangeMap",
    "arguments": "stalingrad"
  }'
```

## Python 使用示例

### 使用测试脚本

```python
from rcon.api_commands import get_rcon_api

rcon_api = get_rcon_api()

# 发送命令
result = rcon_api.send_rcon_command(
    command="Say",
    arguments="【测试消息】Hello from Python!",
    by="管理员"
)

if result['success']:
    print("消息发送成功！")
else:
    print(f"发送失败：{result['error']}")
```

### 批量操作

```python
from rcon.api_commands import get_rcon_api

rcon_api = get_rcon_api()

# 获取所有玩家
players_result = rcon_api.send_rcon_command("GetPlayerIds", "")

if players_result['success']:
    players = players_result['result']['playerIds']
    
    # 给所有玩家发送消息
    for player in players:
        rcon_api.send_rcon_command(
            command="MessagePlayer",
            arguments=f"{player['iD']} 欢迎加入服务器！"
        )
```

## 常用命令参考

### 玩家管理

| 命令 | 参数 | 说明 |
|------|------|------|
| `KickPlayer` | `<player_id>` | 踢出玩家 |
| `BanPlayer` | `<player_id> <duration_seconds> <reason>` | 封禁玩家 |
| `PunishPlayer` | `<player_id>` | 惩罚玩家 |
| `MessagePlayer` | `<player_id> <message>` | 私信玩家 |
| `SwitchPlayer` | `<player_id> <team_id>` | 切换玩家队伍 |

### 服务器管理

| 命令 | 参数 | 说明 |
|------|------|------|
| `GetServerInformation` | `` | 获取服务器信息 |
| `GetPlayerIds` | `` | 获取玩家列表 |
| `ChangeMap` | `<map_name>` | 更换地图 |
| `Say` | `<message>` | 全服消息 |
| `SetNextMap` | `<map_name>` | 设置下一张地图 |

### VIP 管理

| 命令 | 参数 | 说明 |
|------|------|------|
| `AddVIP` | `<player_id>` | 添加 VIP |
| `RemoveVIP` | `<player_id>` | 移除 VIP |
| `GetVIPs` | `` | 获取 VIP 列表 |

## 错误处理

API 可能返回以下错误：

1. **命令不存在**: `Unknown command: <command_name>`
2. **参数错误**: `Invalid arguments for command: <command_name>`
3. **权限不足**: `Permission denied`
4. **服务器未连接**: `RCON server not connected`
5. **内部错误**: `Internal error` (查看日志获取详细信息)

## 安全建议

1. **限制权限**: 只给信任的管理员授予 `api.can_run_raw_commands` 权限
2. **审计日志**: 所有命令执行都会记录到审计日志
3. **参数验证**: 在发送命令前验证参数格式
4. **速率限制**: 避免短时间内发送大量命令

## 调试

如果遇到命令执行失败：

1. 检查 RCON 连接状态
2. 查看服务器日志确认命令格式
3. 验证参数是否符合游戏服务器要求
4. 检查审计日志获取详细错误信息

## 更多信息

- [CRCON 官方文档](https://github.com/deidei/crcon)
- [游戏服务器 RCON 命令参考](https://squad.gamepedia.com/Server_Configuration#RCON_Commands)
- [测试脚本](../test_rcon_command.py)
