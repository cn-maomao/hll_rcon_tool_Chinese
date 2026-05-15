# CRCON 增强版 - 功能扩展实施计划

## 📋 项目概述

基于现有 CRCON v11.9.x 中文增强版，整合三个外部项目能力：
1. **hllrcon** - Python 原生 RCON 客户端库
2. **go-let-observer** - Go 语言实时地图观察与录制工具
3. **HLL_QQ_BOT** - QQ 机器人战绩查询与服务器管理

**目标**：打造功能更强大的 HLL 服务器管理与玩家服务一体化平台。

---

## 🎯 功能模块规划

### 模块一：原生 RCON 控制台集成（基于 hllrcon）

#### 1.1 功能描述
- 在 CRCON Web 界面中嵌入原生 RCON 控制台
- 支持直接发送 RCON 命令并实时查看返回
- 命令自动补全、历史记录、命令收藏
- 支持多服务器同时管理

#### 1.2 技术实现
**依赖项目**: `D:\code\hllrcon`

**核心文件**:
- `hllrcon/hllrcon/rcon.py` - 异步 RCON 客户端
- `hllrcon/hllrcon/connection.py` - 连接管理
- `hllrcon/hllrcon/commands.py` - 命令定义

**实施步骤**:

1. **后端集成** (Python)
   ```python
   # rcon/native_console.py (新建)
   from hllrcon import Rcon
   
   class NativeConsoleService:
       def __init__(self, host, port, password):
           self.rcon = Rcon(host=host, port=port, password=password)
       
       async def execute_command(self, command: str, args: list = None):
           """执行 RCON 命令"""
           async with self.rcon.connect():
               return await self.rcon.send_command(command, args)
   ```

2. **API 端点** (FastAPI)
   ```python
   # rcon/api_native_console.py (新建)
   @app.post("/api/native_console/execute")
   async def execute_command(command: str, args: dict = None):
       service = NativeConsoleService(...)
       result = await service.execute_command(command, args)
       return {"success": True, "data": result}
   ```

3. **前端界面** (React)
   ```jsx
   // rcongui/src/pages/tools/native-console/index.jsx (新建)
   import { Terminal } from 'xterm'
   
   const NativeConsole = () => {
       const [terminal, setTerminal] = useState(null)
       const [commandHistory, setHistory] = useState([])
       
       const executeCommand = async (cmd) => {
           const response = await fetch('/api/native_console/execute', {
               method: 'POST',
               body: JSON.stringify({ command: cmd })
           })
           const result = await response.json()
           terminal.writeln(result.data)
       }
       
       return <div className="native-console">...</div>
   }
   ```

4. **路由配置**
   ```jsx
   // rcongui/src/router.jsx
   {
     path: '/tools/native-console',
     element: <NativeConsole />
   }
   ```

#### 1.3 预期效果
- ✅ 类终端界面，支持 ANSI 颜色
- ✅ 命令自动补全（Tab 键）
- ✅ 历史命令上下键切换
- ✅ 命令输出高亮显示
- ✅ 支持命令别名和宏

---

### 模块二：玩家位置地图录制与回放（基于 go-let-observer）

#### 2.1 功能描述
- 实时录制玩家位置、击杀、死亡等数据
- 地图可视化显示玩家移动轨迹
- 支持录像回放、快进、暂停
- 导出录像文件分享

#### 2.2 技术实现
**依赖项目**: `D:\code\go-let-observer`

**核心文件**:
- `go-let-observer/pkg/record/recorder.go` - 录制器
- `go-let-observer/pkg/record/replayer.go` - 回放器
- `go-let-observer/pkg/rcndata/record.proto` - 数据格式定义
- `go-let-observer/pkg/ui/map.go` - 地图渲染

**实施步骤**:

1. **Go 后端服务化** (新建独立服务)
   ```go
   // observer-service/main.go (新建)
   package main
   
   import (
       "github.com/zMoooooritz/go-let-observer/pkg/record"
       "github.com/zMoooooritz/go-let-loose/pkg/hll"
   )
   
   type ObserverService struct {
       recorder *record.MatchRecorder
       rcon     *hll.RconClient
   }
   
   func (s *ObserverService) StartRecording(serverHost, serverPort, serverPassword string) {
       s.rcon = hll.NewRconClient(serverHost, serverPort, serverPassword)
       gameMap, _ := s.rcon.GetCurrentMap()
       s.recorder, _ = record.NewMatchRecorder("./replays", gameMap)
       
       go func() {
           for {
               data := s.rcon.GetRconDataSnapshot()
               s.recorder.RecordSnapshot(data)
               time.Sleep(100 * time.Millisecond)
           }
       }()
   }
   ```

2. **HTTP API 封装** (Go + Gin)
   ```go
   // observer-service/api.go (新建)
   router.POST("/api/recording/start", startRecording)
   router.POST("/api/recording/stop", stopRecording)
   router.GET("/api/recording/list", listRecordings)
   router.GET("/api/recording/:id/play", playRecording)
   ```

3. **Python 后端集成**
   ```python
   # rcon/observer_service.py (新建)
   import requests
   
   class ObserverServiceClient:
       def __init__(self, base_url="http://localhost:8020"):
           self.base_url = base_url
       
       def start_recording(self, server_config: dict):
           response = requests.post(f"{self.base_url}/api/recording/start", json=server_config)
           return response.json()
       
       def stop_recording(self):
           response = requests.post(f"{self.base_url}/api/recording/stop")
           return response.json()
   ```

4. **前端地图显示** (React + Leaflet/Canvas)
   ```jsx
   // rcongui/src/pages/tools/map-recorder/index.jsx (新建)
   import { MapContainer, TileLayer } from 'react-leaflet'
   
   const MapRecorder = () => {
       const [isRecording, setIsRecording] = useState(false)
       const [players, setPlayers] = useState([])
       
       const startRecording = async () => {
           await fetch('/api/observer/recording/start', { method: 'POST' })
           setIsRecording(true)
       }
       
       // WebSocket 实时更新玩家位置
       useEffect(() => {
           const ws = new WebSocket('ws://localhost:8020/ws/players')
           ws.onmessage = (event) => {
               const data = JSON.parse(event.data)
               setPlayers(data.players)
           }
       }, [])
       
       return (
           <MapContainer center={[0, 0]} zoom={4}>
               <TileLayer url="/maps/{map}_warfare.png" />
               {players.map(p => (
                   <CircleMarker key={p.id} center={[p.x, p.y]} />
               ))}
           </MapContainer>
       )
   }
   ```

5. **录像回放功能**
   ```jsx
   // rcongui/src/pages/tools/map-replayer/index.jsx (新建)
   const MapReplayer = () => {
       const [recordingId, setRecordingId] = useState(null)
       const [isPlaying, setIsPlaying] = useState(false)
       const [playbackSpeed, setSpeed] = useState(1)
       
       const playRecording = async (id) => {
           const ws = new WebSocket(`ws://localhost:8020/ws/replay/${id}`)
           ws.onmessage = (event) => {
               const snapshot = JSON.parse(event.data)
               updatePlayerPositions(snapshot.players)
           }
       }
       
       return (
           <div>
               <button onClick={() => playRecording(recordingId)}>播放</button>
               <button onClick={() => setIsPlaying(!isPlaying)}>
                   {isPlaying ? '暂停' : '继续'}
               </button>
               <select value={playbackSpeed} onChange={e => setSpeed(e.target.value)}>
                   <option value="0.5">0.5x</option>
                   <option value="1">1x</option>
                   <option value="2">2x</option>
               </select>
           </div>
       )
   }
   ```

#### 2.3 预期效果
- ✅ 实时地图显示所有玩家位置（不同颜色区分队伍）
- ✅ 录制文件自动保存到服务器
- ✅ 支持录像列表浏览和搜索
- ✅ 回放控制（播放/暂停/快进/快退）
- ✅ 支持多倍速播放
- ✅ 可导出录像文件（.protobuf 格式）

---

### 模块三：QQ 机器人战绩查询与查服功能（基于 HLL_QQ_BOT）

#### 3.1 功能描述
- QQ 群内查询玩家战绩排行榜
- 查询服务器在线状态和玩家列表
- 玩家在线状态监控与通知
- 战绩统计图表生成

#### 3.2 技术实现
**依赖项目**: `D:\code\HLL_Plugins\HLL_QQ_BOT`

**核心文件**:
- `HLL_QQ_BOT/handler_hll_servers.go` - 服务器查询处理
- `HLL_QQ_BOT/hll.go` - HLL API 客户端
- `HLL_QQ_BOT/collector.go` - 定时数据采集
- `HLL_QQ_BOT/rank.go` - 排行榜查询
- `HLL_QQ_BOT/storage_sqlite.go` - SQLite 存储

**实施步骤**:

1. **Python 重写核心功能**
   ```python
   # rcon/qq_bot_service.py (新建)
   import sqlite3
   import requests
   from datetime import datetime
   
   class HLLAPIClient:
       """hll.because.wiki API 客户端"""
       BASE_URL = "https://hll.because.wiki/player/rank"
       
       def fetch_rank(self, rank_type: int) -> list:
           """获取排行榜数据"""
           response = requests.get(f"{self.BASE_URL}?type={rank_type}")
           data = response.json()
           return data['data']['rank']
       
       def search_player(self, name: str) -> list:
           """搜索玩家"""
           response = requests.get(f"{self.BASE_URL}/search", params={"name": name})
           data = response.json()
           return data['data']['players']
   
   class BattlemetricsClient:
       """Battlemetrics API 客户端"""
       BASE_URL = "https://api.battlemetrics.com"
       
       def get_servers(self, server_ids: list) -> list:
           """获取服务器列表"""
           servers = []
           for server_id in server_ids:
               response = requests.get(f"{self.BASE_URL}/servers/{server_id}")
               servers.append(response.json()['data'])
           return servers
       
       def get_players(self, server_id: str, limit: int = 100) -> list:
           """获取服务器玩家列表"""
           response = requests.get(
               f"{self.BASE_URL}/servers/{server_id}/players",
               params={"limit": limit}
           )
           return response.json()['data']
   
   class PlayerSessionDB:
       """玩家会话数据库（SQLite）"""
       def __init__(self, db_path: str):
           self.conn = sqlite3.connect(db_path)
           self._init_tables()
       
       def _init_tables(self):
           cursor = self.conn.cursor()
           cursor.execute('''
               CREATE TABLE IF NOT EXISTS player_sessions (
                   id INTEGER PRIMARY KEY AUTOINCREMENT,
                   player_id TEXT NOT NULL,
                   player_name TEXT NOT NULL,
                   server_id TEXT NOT NULL,
                   server_name TEXT NOT NULL,
                   login_time DATETIME NOT NULL,
                   logout_time DATETIME,
                   duration_seconds INTEGER
               )
           ''')
           self.conn.commit()
       
       def record_login(self, player_id: str, player_name: str, server_id: str, server_name: str):
           """记录玩家上线"""
           cursor = self.conn.cursor()
           cursor.execute('''
               INSERT INTO player_sessions (player_id, player_name, server_id, server_name, login_time)
               VALUES (?, ?, ?, ?, ?)
           ''', (player_id, player_name, server_id, server_name, datetime.now()))
           self.conn.commit()
       
       def record_logout(self, player_id: str):
           """记录玩家下线"""
           cursor = self.conn.cursor()
           cursor.execute('''
               UPDATE player_sessions
               SET logout_time = ?, duration_seconds = strftime('%s', 'now') - strftime('%s', login_time)
               WHERE player_id = ? AND logout_time IS NULL
           ''', (datetime.now(), player_id))
           self.conn.commit()
   ```

2. **定时采集器**
   ```python
   # rcon/collector_service.py (新建)
   import threading
   import time
   from .qq_bot_service import BattlemetricsClient, PlayerSessionDB
   
   class CollectorService:
       """定时采集玩家在线数据"""
       def __init__(self, server_ids: list, interval: int = 60):
           self.server_ids = server_ids
           self.interval = interval
           self.bm_client = BattlemetricsClient()
           self.db = PlayerSessionDB("data/player_sessions.db")
           self.last_snapshot = {}  # {server_id: {player_id: player_data}}
       
       def start(self):
           """启动采集器"""
           thread = threading.Thread(target=self._collect_loop, daemon=True)
           thread.start()
       
       def _collect_loop(self):
           while True:
               for server_id in self.server_ids:
                   self._collect_once(server_id)
                   time.sleep(self.interval)
       
       def _collect_once(self, server_id: str):
           """采集一次服务器数据"""
           try:
               # 获取服务器信息
               server = self.bm_client.get_servers([server_id])[0]
               is_online = server['status'] == 'online'
               
               # 获取玩家列表
               players = self.bm_client.get_players(server_id)
               cur_map = {p['id']: p for p in players}
               
               # 比对上线/下线
               prev = self.last_snapshot.get(server_id, {})
               
               # 上线
               for player_id, player in cur_map.items():
                   if player_id not in prev:
                       self.db.record_login(
                           player_id=player['attributes']['name'],
                           player_name=player['attributes']['name'],
                           server_id=server_id,
                           server_name=server['attributes']['name']
                       )
               
               # 下线
               for player_id in prev:
                   if player_id not in cur_map:
                       self.db.record_logout(player_id)
               
               self.last_snapshot[server_id] = cur_map
               
           except Exception as e:
               logger.error(f"采集失败：{e}")
   ```

3. **战绩查询 API**
   ```python
   # rcon/api_stats_query.py (新建)
   from fastapi import APIRouter
   from .qq_bot_service import HLLAPIClient, BattlemetricsClient
   
   router = APIRouter()
   
   @router.get("/api/stats/rank/{rank_type}")
   async def get_rank(rank_type: int, limit: int = 10):
       """获取排行榜"""
       client = HLLAPIClient()
       rank_data = client.fetch_rank(rank_type)
       return {"success": True, "data": rank_data[:limit]}
   
   @router.get("/api/stats/player/{player_id}")
   async def get_player_stats(player_id: str):
       """获取玩家详情"""
       client = HLLAPIClient()
       # 需要实现 fetch_player_detail 方法
       stats = client.fetch_player_detail(player_id)
       return {"success": True, "data": stats}
   
   @router.get("/api/servers/cn")
   async def get_cn_servers():
       """获取国服服务器列表"""
       client = BattlemetricsClient()
       # 从配置文件读取国服服务器 ID 列表
       server_ids = config.CN_SERVER_IDS
       servers = client.get_servers(server_ids)
       return {"success": True, "data": servers}
   
   @router.get("/api/player/online/{player_id}")
   async def check_player_online(player_id: str):
       """查询玩家在线状态"""
       db = PlayerSessionDB("data/player_sessions.db")
       # 查询最近一次上线记录
       cursor = db.conn.cursor()
       cursor.execute('''
           SELECT * FROM player_sessions
           WHERE player_id = ? AND logout_time IS NULL
           ORDER BY login_time DESC LIMIT 1
       ''', (player_id,))
       session = cursor.fetchone()
       
       if session:
           return {"success": True, "data": {"online": True, "session": session}}
       else:
           return {"success": True, "data": {"online": False}}
   ```

4. **战绩图表生成**
   ```python
   # rcon/chart_renderer.py (新建)
   import matplotlib.pyplot as plt
   import matplotlib.font_manager as fm
   from io import BytesIO
   import base64
   
   class ChartRenderer:
       """战绩图表渲染器"""
       def __init__(self):
           # 加载中文字体
           self.font = fm.FontProperties(fname='C:/Windows/Fonts/simhei.ttf')
       
       def render_rank_chart(self, rank_data: list, title: str = "排行榜") -> str:
           """渲染排行榜图片"""
           fig, ax = plt.subplots(figsize=(10, 6))
           
           names = [item['player_name'] for item in rank_data[:10]]
           values = [item['score'] for item in rank_data[:10]]
           
           ax.barh(names, values)
           ax.set_xlabel('分数', fontproperties=self.font)
           ax.set_title(title, fontproperties=self.font)
           
           # 保存到内存
           buf = BytesIO()
           plt.savefig(buf, format='png', bbox_inches='tight')
           buf.seek(0)
           
           # 转为 Base64
           img_base64 = base64.b64encode(buf.read()).decode('utf-8')
           return f"data:image/png;base64,{img_base64}"
       
       def render_online_history_chart(self, player_sessions: list) -> str:
           """渲染玩家在线历史图表"""
           fig, ax = plt.subplots(figsize=(10, 6))
           
           # 按日期分组统计时长
           daily_duration = {}
           for session in player_sessions:
               date = session['login_time'][:10]
               duration = session['duration_seconds'] or 0
               daily_duration[date] = daily_duration.get(date, 0) + duration
           
           dates = list(daily_duration.keys())
           durations = [daily_duration[d] / 3600 for d in dates]  # 转为小时
           
           ax.plot(dates, durations, marker='o')
           ax.set_ylabel('时长 (小时)', fontproperties=self.font)
           ax.set_title('过去 7 天游玩时长', fontproperties=self.font)
           plt.xticks(rotation=45)
           
           buf = BytesIO()
           plt.savefig(buf, format='png', bbox_inches='tight')
           buf.seek(0)
           
           img_base64 = base64.b64encode(buf.read()).decode('utf-8')
           return f"data:image/png;base64,{img_base64}"
   ```

5. **前端查询界面**
   ```jsx
   // rcongui/src/pages/tools/stats-query/index.jsx (新建)
   const StatsQuery = () => {
       const [queryType, setQueryType] = useState('rank')
       const [rankType, setRankType] = useState(1)
       const [playerId, setPlayerId] = useState('')
       const [result, setResult] = useState(null)
       
       const rankTypes = [
           { id: 1, name: '刀神榜' },
           { id: 2, name: '步兵榜' },
           { id: 3, name: '车组榜' },
           { id: 4, name: '玩家总榜' },
           { id: 5, name: '炮兵榜' },
           // ... 更多榜单
       ]
       
       const handleQuery = async () => {
           let url = ''
           if (queryType === 'rank') {
               url = `/api/stats/rank/${rankType}?limit=10`
           } else if (queryType === 'player') {
               url = `/api/stats/player/${playerId}`
           } else if (queryType === 'online') {
               url = `/api/player/online/${playerId}`
           }
           
           const response = await fetch(url)
           const data = await response.json()
           setResult(data.data)
       }
       
       return (
           <div className="stats-query">
               <select value={queryType} onChange={e => setQueryType(e.target.value)}>
                   <option value="rank">排行榜</option>
                   <option value="player">玩家详情</option>
                   <option value="online">在线状态</option>
               </select>
               
               {queryType === 'rank' && (
                   <select value={rankType} onChange={e => setRankType(e.target.value)}>
                       {rankTypes.map(rt => (
                           <option key={rt.id} value={rt.id}>{rt.name}</option>
                       ))}
                   </select>
               )}
               
               {(queryType === 'player' || queryType === 'online') && (
                   <input
                       type="text"
                       value={playerId}
                       onChange={e => setPlayerId(e.target.value)}
                       placeholder="输入玩家 UID 或名称"
                   />
               )}
               
               <button onClick={handleQuery}>查询</button>
               
               {result && (
                   <div className="result">
                       {queryType === 'rank' && (
                           <table>
                               <thead>
                                   <tr>
                                       <th>排名</th>
                                       <th>玩家</th>
                                       <th>分数</th>
                                   </tr>
                               </thead>
                               <tbody>
                                   {result.map((item, idx) => (
                                       <tr key={item.player_id}>
                                           <td>{idx + 1}</td>
                                           <td>{item.player_name}</td>
                                           <td>{item.score}</td>
                                       </tr>
                                   ))}
                               </tbody>
                           </table>
                       )}
                   </div>
               )}
           </div>
       )
   }
   ```

6. **QQ 机器人对接** (可选，如需独立 QQ 机器人)
   ```python
   # rcon/qq_bot_adapter.py (新建)
   """
   QQ 官方机器人平台适配器
   使用 WebSocket 接收 QQ 消息并回复
   """
   import asyncio
   import websockets
   import json
   
   class QQBotAdapter:
       def __init__(self, app_id: str, token: str, secret: str):
           self.app_id = app_id
           self.token = token
           self.secret = secret
           self.ws_url = f"wss://sandbox.api.sgroup.qq.com/websocket"
       
       async def connect(self):
           """连接 QQ 机器人 WebSocket"""
           async with websockets.connect(self.ws_url) as ws:
               # 发送鉴权消息
               auth_data = {
                   "op": 2,
                   "d": {
                       "token": f"Bot {self.app_id}.{self.token}",
                       "intents": 1 << 9,  # 群消息意图
                       "shard": [0, 1]
                   }
               }
               await ws.send(json.dumps(auth_data))
               
               # 监听消息
               async for message in ws:
                   data = json.loads(message)
                   if data.get('t') == 'MESSAGE_CREATE':
                       await self.handle_message(data['d'])
       
       async def handle_message(self, message: dict):
           """处理收到的消息"""
           content = message['content']
           channel_id = message['channel_id']
           
           # 解析命令
           if content.startswith('/rank'):
               # 查询排行榜
               rank_type = self.parse_rank_type(content)
               rank_data = await self.query_rank(rank_type)
               await self.send_message(channel_id, self.format_rank_message(rank_data))
           
           elif content.startswith('/player'):
               # 查询玩家详情
               player_id = content.split()[1]
               player_data = await self.query_player(player_id)
               await self.send_message(channel_id, self.format_player_message(player_data))
       
       async def send_message(self, channel_id: str, content: str):
           """发送消息到 QQ 群"""
           # 调用 QQ 官方 API 发送消息
           pass
   ```

#### 3.3 预期效果
- ✅ 支持 17 种排行榜查询（刀神榜、步兵榜、车组榜等）
- ✅ 支持玩家详情查询（击杀、死亡、K/D、武器细分等）
- ✅ 支持玩家名称搜索（模糊匹配）
- ✅ 服务器列表查询（国服/全球）
- ✅ 玩家在线状态监控
- ✅ 战绩统计图表生成
- ✅ 可选：独立 QQ 机器人部署

---

## 📅 实施时间表

### 第一阶段：基础准备（1-2 周）
- [ ] 研究 hllrcon 库 API 和使用方式
- [ ] 研究 go-let-observer 录制和回放机制
- [ ] 研究 HLL_QQ_BOT 数据采集和查询逻辑
- [ ] 设计数据库 schema（玩家会话、录像元数据等）
- [ ] 创建项目目录结构和配置文件模板

### 第二阶段：原生 RCON 控制台（2-3 周）
- [ ] 集成 hllrcon 库到现有 Python 项目
- [ ] 实现后端命令执行 API
- [ ] 开发前端终端界面（xterm.js）
- [ ] 实现命令历史、自动补全功能
- [ ] 测试和调试

### 第三阶段：地图录制与回放（3-4 周）
- [ ] 将 go-let-observer 改造为独立服务
- [ ] 实现 HTTP API 和 WebSocket 接口
- [ ] Python 后端集成 Observer 服务客户端
- [ ] 开发前端地图显示组件（Leaflet）
- [ ] 实现录像列表和回放控制
- [ ] 测试录制和回放功能

### 第四阶段：战绩查询功能（2-3 周）
- [ ] Python 重写 HLL API 和 Battlemetrics 客户端
- [ ] 实现定时采集器服务
- [ ] 创建 SQLite 数据库和表结构
- [ ] 开发战绩查询 API 端点
- [ ] 实现图表渲染功能（matplotlib）
- [ ] 开发前端查询界面
- [ ] 测试查询功能

### 第五阶段：集成与优化（1-2 周）
- [ ] 统一配置管理（.env 文件）
- [ ] 统一日志系统
- [ ] 性能优化（缓存、数据库索引）
- [ ] 错误处理和重试机制
- [ ] 文档编写
- [ ] 用户测试和反馈收集

---

## 📁 项目目录结构

```
d:\code\hll_rcon_tool_Chinese\
├── rcon/
│   ├── native_console.py          # 原生 RCON 控制台服务
│   ├── observer_service.py        # 地图录制服务客户端
│   ├── qq_bot_service.py          # QQ 机器人服务（战绩查询）
│   ├── collector_service.py       # 定时数据采集器
│   ├── chart_renderer.py          # 图表渲染器
│   ├── api_native_console.py      # 原生控制台 API
│   ├── api_observer.py            # 地图录制 API
│   ├── api_stats_query.py         # 战绩查询 API
│   └── qq_bot_adapter.py          # QQ 机器人适配器（可选）
├── rcongui/src/pages/tools/
│   ├── native-console/            # 原生控制台页面
│   │   └── index.jsx
│   ├── map-recorder/              # 地图录制页面
│   │   └── index.jsx
│   ├── map-replayer/              # 地图回放页面
│   │   └── index.jsx
│   └── stats-query/               # 战绩查询页面
│       └── index.jsx
├── observer-service/              # Go 语言地图观察服务（独立）
│   ├── main.go
│   ├── api.go
│   └── ...
├── data/
│   ├── replays/                   # 录像文件存储
│   ├── player_sessions.db         # 玩家会话数据库
│   └── charts/                    # 生成的图表缓存
└── docs/
    ├── native-console.md          # 原生控制台使用文档
    ├── map-recorder.md            # 地图录制使用文档
    └── stats-query.md             # 战绩查询使用文档
```

---

## 🔧 技术栈

### 后端
- **Python 3.11+**: FastAPI, SQLAlchemy, SQLite
- **Go 1.21+**: Gin, WebSocket, Protobuf
- **依赖库**: 
  - hllrcon (Python RCON 客户端)
  - go-let-observer (Go 地图观察)
  - requests, matplotlib (HTTP 和图表)

### 前端
- **React 18+**: 组件开发
- **MUI**: UI 组件库
- **xterm.js**: 终端模拟
- **Leaflet**: 地图显示
- **WebSocket**: 实时数据推送

### 数据库
- **PostgreSQL**: 主数据库（现有）
- **SQLite**: 玩家会话数据（新增）
- **Redis**: 缓存（现有）

---

## ⚠️ 注意事项

1. **性能考虑**
   - 地图录制会产生大量数据（每 100ms 一次快照），需要合理设置录制间隔
   - 玩家数据采集频率不宜过高（建议 60 秒以上），避免触发 Battlemetrics API 限流
   - 录像文件需要定期清理或归档

2. **安全性**
   - RCON 密码需要加密存储
   - API 端点需要身份验证
   - 录像文件访问需要权限控制

3. **兼容性**
   - 确保 hllrcon 库与现有 RCON 连接代码兼容
   - go-let-observer 服务需要独立端口（建议 8020）
   - QQ 机器人需要单独部署（可选）

4. **可维护性**
   - 所有新增代码需要添加类型注解
   - 关键函数需要文档字符串
   - 单元测试覆盖率目标 80%

---

## 📝 下一步行动

1. **立即可做**:
   - [ ] 安装 hllrcon 库：`pip install hllrcon`
   - [ ] 编译 go-let-observer：`go build -o observer-service.exe`
   - [ ] 创建数据库迁移脚本

2. **优先级排序**:
   - P0: 原生 RCON 控制台（最实用）
   - P1: 战绩查询功能（玩家需求高）
   - P2: 地图录制回放（开发成本高）

---

## 📞 联系方式

如有问题或建议，请联系项目维护者。

**创建时间**: 2026-03-16  
**版本**: v1.0  
**状态**: 计划阶段
