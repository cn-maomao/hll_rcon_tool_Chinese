# RCON 原生控制台快速开始指南

## 5 分钟快速上手

### 步骤 1: 确认配置

确保 `.env` 文件中配置了游戏服务器连接信息：

```ini
HLL_HOST=你的游戏服务器 IP
HLL_PORT=你的 RCON 端口
HLL_PASSWORD=你的 RCON 密码
```

### 步骤 2: 启动服务

```bash
# Windows
.\start.ps1

# Linux
./start.sh
```

### 步骤 3: 测试功能

运行测试脚本验证功能：

```bash
python test_rcon_command.py
```

如果看到 "所有测试完成！" 说明功能正常。

### 步骤 4: 使用 API

#### 方法 1: 使用 curl

```bash
# 获取服务器信息
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"command": "GetServerInformation", "arguments": ""}'
```

#### 方法 2: 使用 Python

```python
from rcon.api_commands import get_rcon_api

rcon_api = get_rcon_api()

# 发送全服消息
result = rcon_api.send_rcon_command(
    command="Say",
    arguments="【测试】原生控制台功能正常！"
)

print(f"成功：{result['success']}")
```

#### 方法 3: 使用 Postman

1. 打开 Postman
2. 创建新请求：
   - 方法：POST
   - URL: `http://localhost:8010/api/run_raw_command`
   - Headers:
     - `Content-Type: application/json`
     - `Authorization: Bearer YOUR_TOKEN`
   - Body (raw JSON):
     ```json
     {
       "command": "GetPlayerIds",
       "arguments": ""
     }
     ```
3. 点击 Send

## 常用命令速查

### 玩家管理

```bash
# 踢出玩家
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "KickPlayer", "arguments": "123"}'

# 封禁玩家（封禁 1 小时）
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "BanPlayer", "arguments": "123 3600 作弊"}'

# 惩罚玩家
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "PunishPlayer", "arguments": "123"}'
```

### 服务器管理

```bash
# 获取玩家列表
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "GetPlayerIds", "arguments": ""}'

# 发送全服消息
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "Say", "arguments": "【系统】服务器将在 5 分钟后重启"}'

# 更换地图
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "ChangeMap", "arguments": "stalingrad"}'
```

### VIP 管理

```bash
# 添加 VIP
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "AddVIP", "arguments": "123"}'

# 移除 VIP
curl -X POST http://localhost:8010/api/run_raw_command \
  -H "Content-Type: application/json" \
  -d '{"command": "RemoveVIP", "arguments": "123"}'
```

## 权限配置

要使用原生控制台功能，需要 `api.can_run_raw_commands` 权限。

### 在管理面板中配置

1. 登录管理面板
2. 进入 "管理" → "权限管理"
3. 选择用户或角色
4. 勾选 "API 权限" → "can_run_raw_commands"
5. 保存

## 故障排查

### 问题 1: 连接失败

**错误**: `RCON server not connected`

**解决**:
1. 检查 `.env` 中的 HLL_HOST、HLL_PORT、HLL_PASSWORD
2. 确认游戏服务器正在运行
3. 检查防火墙设置

### 问题 2: 权限不足

**错误**: `Permission denied`

**解决**:
1. 确认用户有 `api.can_run_raw_commands` 权限
2. 联系管理员授予权限

### 问题 3: 命令执行失败

**错误**: `Command returned FAIL`

**解决**:
1. 检查命令格式是否正确
2. 查看游戏服务器日志
3. 确认参数符合要求

## 下一步

- 阅读完整的 [API 使用文档](./RCON_NATIVE_CONSOLE_API.md)
- 查看 [实现总结](./RCON_NATIVE_CONSOLE_IMPLEMENTATION.md)
- 探索更多 [RCON 命令](https://squad.gamepedia.com/Server_Configuration#RCON_Commands)

## 获取帮助

- 查看项目 [README](../README.md)
- 提交 Issue
- 查看审计日志
