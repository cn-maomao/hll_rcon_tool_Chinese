# 新功能快速开始指南

本文档提供新功能模块的快速上手指南。

---

## 📦 前置准备

### 1. 安装依赖

#### Python 依赖
```powershell
# 激活虚拟环境（如使用）
# .\venv\Scripts\Activate.ps1

# 安装 hllrcon（原生 RCON 控制台）
pip install hllrcon

# 安装其他依赖
pip install matplotlib requests websockets
```

#### Go 依赖（地图录制服务）
```powershell
# 进入 go-let-observer 目录
cd D:\code\go-let-observer

# 编译为独立服务
go build -o observer-service.exe

# 或者安装到系统路径
go install github.com/zMoooooritz/go-let-observer@latest
```

### 2. 配置文件

在 `.env` 文件中添加以下配置（可选）：

```ini
# ========== 原生 RCON 控制台 ==========
NATIVE_CONSOLE_ENABLED=true

# ========== 地图录制服务 ==========
OBSERVER_SERVICE_ENABLED=true
OBSERVER_SERVICE_HOST=localhost
OBSERVER_SERVICE_PORT=8020
OBSERVER_REPLAYS_DIR=./data/replays

# ========== 战绩查询 ==========
STATS_QUERY_ENABLED=true
BATTLEMETRICS_API_KEY=  # 可选，Battlemetrics API Key
CN_SERVER_IDS=server1,server2,server3  # 国服服务器 ID 列表

# ========== QQ 机器人（可选） ==========
QQ_BOT_ENABLED=false
QQ_BOT_APPID=
QQ_BOT_TOKEN=
QQ_BOT_SECRET=
```

---

## 🎮 模块一：原生 RCON 控制台

### 启动服务

1. **启动 CRCON 主服务**
   ```powershell
   .\start.ps1
   ```

2. **访问控制台页面**
   - 打开浏览器访问：`http://localhost:8010/tools/native-console`
   - 或使用左侧菜单：**工具** → **原生控制台**

### 基本使用

1. **连接服务器**
   - 首次使用需要配置 RCON 连接信息
   - 进入 **设置** → **RCON 连接设置**
   - 填写服务器 IP、端口、密码

2. **发送命令**
   ```
   # 示例命令
   get_players
   change_map stalingrad_warfare
   broadcast 欢迎来到服务器！
   ```

3. **使用技巧**
   - **Tab 键**: 自动补全命令
   - **↑/↓键**: 切换历史命令
   - **Ctrl+L**: 清空终端
   - **Ctrl+K**: 收藏当前命令

### 常用命令

| 命令 | 说明 | 示例 |
|------|------|------|
| `get_players` | 获取在线玩家列表 | `get_players` |
| `get_status` | 获取服务器状态 | `get_status` |
| `change_map <地图>` | 更换地图 | `change_map stalingrad_warfare` |
| `broadcast <消息>` | 全服广播 | `broadcast 欢迎！` |
| `temp_ban <玩家 ID>` | 临时封禁 | `temp_ban 76561199219607991` |
| `perma_ban <玩家 ID>` | 永久封禁 | `perma_ban 76561199219607991` |
| `switch_team <玩家 ID>` | 切换队伍 | `switch_team player123` |

---

## 🗺️ 模块二：玩家位置地图录制

### 启动服务

1. **启动地图录制服务（Go）**
   ```powershell
   # 方式 1：直接运行编译好的程序
   cd D:\code\go-let-observer
   .\observer-service.exe -host <RCON_HOST> -port <RCON_PORT> -password <RCON_PASSWORD>
   
   # 方式 2：使用配置文件
   .\observer-service.exe -config config.yaml
   ```

2. **启动 CRCON 主服务**
   ```powershell
   .\start.ps1
   ```

3. **访问地图页面**
   - 浏览器访问：`http://localhost:8010/tools/map-recorder`
   - 菜单：**工具** → **地图录制**

### 录制功能

1. **开始录制**
   - 点击 **开始录制** 按钮
   - 选择要录制的服务器
   - 系统自动开始记录玩家位置

2. **录制选项**
   - **快照间隔**: 默认 100ms（可调整）
   - **自动停止**: 比赛结束时自动停止
   - **保存路径**: `./data/replays/`

3. **停止录制**
   - 点击 **停止录制** 按钮
   - 或等待比赛结束自动停止
   - 录像文件自动保存为 `.protobuf` 格式

### 回放功能

1. **浏览录像列表**
   - 访问：**工具** → **地图回放**
   - 查看所有已保存的录像

2. **播放录像**
   - 选择录像文件
   - 点击 **播放** 按钮
   - 支持控制：
     - **播放/暂停**: 空格键
     - **快进**: → 键
     - **快退**: ← 键
     - **倍速**: 选择 0.5x / 1x / 2x / 4x

3. **导出录像**
   - 选择录像
   - 点击 **导出** 按钮
   - 选择保存路径
   - 可分享给其他玩家

### 地图显示说明

- **红色圆点**: 轴心国玩家
- **蓝色圆点**: 同盟国玩家
- **绿色标记**: 据点位置
- **坦克图标**: 装甲单位位置
- **轨迹线**: 玩家移动路径（可选）

---

## 📊 模块三：战绩查询

### 启动服务

1. **启动采集器（后台运行）**
   ```python
   # rcon/collector_service.py 会自动启动
   # 无需手动操作
   ```

2. **访问查询页面**
   - 浏览器访问：`http://localhost:8010/tools/stats-query`
   - 菜单：**工具** → **战绩查询**

### 排行榜查询

1. **选择榜单类型**
   | 编号 | 榜单名称 | 快捷键 |
   |------|---------|--------|
   | 1 | 刀神榜 | dsb |
   | 2 | 步兵榜 | bb |
   | 3 | 车组榜 | cz |
   | 4 | 玩家总榜 | zb |
   | 5 | 炮兵榜 | pb |
   | 6 | 指挥榜 | zh |
   | 7 | 标记榜 | bj |
   | 8 | 连杀榜 | ls |
   | 9 | 回合榜 | hh |
   | 10 | 狙击榜 | jj |
   | 11 | 机枪榜 | jq |
   | 12 | 内鬼榜 | ng |
   | 13 | 战神榜 | zs |
   | 14 | 杀神榜 | ss |
   | 15 | 三公斤 | sgj |
   | 16 | 南渡北踢 | ndbt |
   | 17 | 捞逼榜 | lb |

2. **查询方式**
   - **编号查询**: 输入数字 `1` 查询刀神榜
   - **拼音首字母**: 输入 `dsb` 查询刀神榜
   - **中文名称**: 输入 `刀神` 查询刀神榜

3. **自定义条数**
   - 默认显示 Top 10
   - 可调整显示 Top 20/30/50

### 玩家详情查询

1. **通过 UID 查询**
   ```
   输入：76561199219607991
   ```
   显示：
   - 总击杀/死亡
   - K/D 比率
   - 各武器击杀数
   - 游戏时长
   - 最近比赛记录

2. **通过名称搜索**
   ```
   输入：catcat
   ```
   显示前 10 个匹配结果，可选择序号查看详情

3. **数据可视化**
   - 武器击杀分布饼图
   - 游戏时长柱状图
   - K/D 趋势折线图

### 服务器查询

1. **国服服务器列表**
   - 命令：`/cnhlls`
   - 显示前 10 个国服服务器
   - 按在线人数排序

2. **全球服务器列表**
   - 命令：`/hlls`
   - 显示前 20 个全球服务器

3. **关键词搜索**
   ```
   /scnhll 天际  # 搜索国服包含"天际"的服务器
   /shll 172     # 搜索全球包含"172"的服务器
   ```

### 玩家在线状态

1. **查询在线状态**
   ```
   输入玩家 UID 或名称
   点击查询
   ```

2. **显示信息**
   - 当前是否在线
   - 所在服务器
   - 上线时间
   - 已游玩时长

3. **历史查询**
   - 过去 7 天在线记录
   - 每日游玩时长统计
   - 柱状图可视化

---

## 🤖 可选：部署 QQ 机器人

### 配置 QQ 开放平台

1. **注册应用**
   - 访问 [QQ 开放平台](https://q.qq.com/)
   - 创建机器人应用
   - 获取 `APPID`、`TOKEN`、`SECRET`

2. **配置环境变量**
   ```ini
   QQ_BOT_ENABLED=true
   QQ_BOT_APPID=你的 APPID
   QQ_BOT_TOKEN=你的 TOKEN
   QQ_BOT_SECRET=你的 SECRET
   ```

3. **部署机器人**
   ```powershell
   # 方式 1：使用 CRCON 内置适配器
   python -m rcon.qq_bot_adapter
   
   # 方式 2：独立部署（参考 HLL_QQ_BOT 项目）
   cd D:\code\HLL_Plugins\HLL_QQ_BOT
   go run .
   ```

### QQ 群指令

在 QQ 群中 @机器人 发送：

```
/rank 刀神        # 查询刀神榜
/player 76561199219607991  # 查询玩家详情
/cnhlls          # 国服服务器列表
/shllp catcat    # 查询玩家在线状态
```

---

## ⚙️ 高级配置

### 数据库配置

战绩查询功能使用 SQLite 存储玩家会话数据：

```python
# 数据库路径
data/player_sessions.db

# 自动创建表结构
# - player_sessions: 玩家上线/下线记录
# - server_check: 服务器巡检记录
```

### 录像文件管理

```powershell
# 录像存储路径
data/replays/

# 自动清理策略（建议配置定时任务）
# 保留最近 30 天的录像
find ./data/replays -name "*.protobuf" -mtime +30 -delete
```

### 性能优化

1. **采集器间隔调整**
   ```ini
   # .env
   COLLECTOR_INTERVAL=120  # 秒，默认 60 秒
   ```

2. **录像快照间隔**
   ```go
   // observer-service/config.yaml
   snapshot_interval: 200ms  # 默认 100ms
   ```

3. **缓存配置**
   ```ini
   # .env
   STATS_CACHE_TTL=300  # 秒，排行榜数据缓存时间
   ```

---

## 🐛 常见问题

### 1. 原生控制台连接失败
**问题**: 点击连接后显示"连接超时"

**解决**:
- 检查 RCON 连接设置是否正确
- 确认游戏服务器 RCON 端口已开放
- 检查防火墙设置

### 2. 地图录制服务启动失败
**问题**: `observer-service.exe` 启动时报错

**解决**:
- 确认 Go 运行环境已安装
- 检查 RCON  credentials 是否正确
- 查看日志文件 `observer-service.log`

### 3. 战绩查询无数据
**问题**: 查询结果显示"暂无数据"

**解决**:
- 确认采集器已启动（检查日志）
- 确认 `CN_SERVER_IDS` 已配置
- 等待采集器运行一个周期（约 5 分钟）

### 4. 图表无法显示
**问题**: 战绩查询页面图表区域空白

**解决**:
- 检查是否安装 `matplotlib` 库
- 确认中文字体文件存在（`C:/Windows/Fonts/simhei.ttf`）
- 清除浏览器缓存后重试

---

## 📞 获取帮助

- **详细文档**: [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)
- **项目主页**: [GitHub](https://github.com/your-repo/hll_rcon_tool_Chinese)
- **问题反馈**: 提交 Issue

**最后更新**: 2026-03-16
