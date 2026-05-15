# CRCON 增强版 - 系统架构

## 整体架构图

```mermaid
graph TB
    subgraph "用户界面层"
        A[Web 前端<br/>React + MUI]
        B[QQ 机器人<br/>可选]
    end
    
    subgraph "应用服务层"
        C[CRCON 主服务<br/>FastAPI + Python]
        D[地图观察服务<br/>Go + Gin]
    end
    
    subgraph "核心功能模块"
        C1[原生 RCON 控制台]
        C2[地图录制回放]
        C3[战绩查询]
        C4[玩家数据采集]
    end
    
    subgraph "数据层"
        D1[(PostgreSQL<br/>主数据库)]
        D2[(SQLite<br/>玩家会话)]
        D3[(Redis<br/>缓存)]
        D4[录像文件<br/>.protobuf]
    end
    
    subgraph "外部服务"
        E1[HLL 游戏服务器<br/>RCON 协议]
        E2[hll.because.wiki<br/>排行榜 API]
        E3[Battlemetrics<br/>服务器数据]
        E4[QQ 开放平台<br/>机器人 API]
    end
    
    A -->|HTTP/WebSocket| C
    B -->|WebSocket| C
    C --> C1
    C --> C2
    C --> C3
    C --> C4
    C --> D1
    C --> D2
    C --> D3
    D --> C2
    D --> D4
    C1 -->|RCON 命令 | E1
    C2 -->|RCON 数据 | E1
    C3 -->|HTTP API| E2
    C3 -->|HTTP API| E3
    C4 -->|HTTP API| E3
    B -->|HTTP API| E4
```

## 数据流图

### 原生 RCON 控制台数据流

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as 前端界面
    participant A as API 服务
    participant R as hllrcon 库
    participant S as HLL 服务器
    
    U->>F: 输入命令
    F->>A: POST /api/native_console/execute
    A->>R: execute_command()
    R->>S: RCON 协议
    S-->>R: 命令结果
    R-->>A: 返回数据
    A-->>F: JSON 响应
    F-->>U: 显示结果
```

### 地图录制数据流

```mermaid
sequenceDiagram
    participant G as Go 观察服务
    participant H as HLL 服务器
    participant P as Python 服务
    participant D as 数据库
    participant F as 前端界面
    
    loop 每 100ms
        G->>H: 获取玩家位置
        H-->>G: 玩家数据快照
        G->>G: 保存为 protobuf
    end
    
    G->>P: WebSocket 推送
    P->>D: 存储元数据
    P->>F: 实时更新地图
```

### 战绩查询数据流

```mermaid
sequenceDiagram
    participant U as 用户
    participant F as 前端
    participant A as API 服务
    participant C as 采集器
    participant E as 外部 API
    participant D as SQLite
    
    U->>F: 查询请求
    F->>A: GET /api/stats/rank/1
    A->>E: HTTP API 请求
    E-->>A: 排行榜数据
    A->>A: 缓存结果
    A-->>F: 返回数据
    F-->>U: 显示榜单
    
    C->>E: 轮询服务器数据
    E-->>C: 玩家列表
    C->>D: 记录上下线
```

## 模块依赖关系

```mermaid
graph LR
    subgraph "前端模块"
        A[原生控制台页面]
        B[地图录制页面]
        C[地图回放页面]
        D[战绩查询页面]
    end
    
    subgraph "后端模块"
        E[native_console.py]
        F[observer_service.py]
        G[qq_bot_service.py]
        H[collector_service.py]
        I[chart_renderer.py]
    end
    
    subgraph "外部库"
        J[hllrcon]
        K[go-let-observer]
        L[matplotlib]
        M[requests]
    end
    
    A --> E
    B --> F
    C --> F
    D --> G
    D --> I
    E --> J
    F --> K
    G --> L
    G --> M
    H --> M
```

## 部署架构

### 原生模式部署

```mermaid
graph TB
    subgraph "服务器"
        A[Nginx 反向代理]
        B[CRCON Python 服务<br/>端口 8010]
        C[Observer Go 服务<br/>端口 8020]
        D[PostgreSQL<br/>端口 5432]
        E[Redis<br/>端口 6379]
    end
    
    F[用户浏览器] -->|HTTP 80/443| A
    A -->|代理 | B
    A -->|代理 | C
    B --> D
    B --> E
    C --> B
```

### Docker 模式部署

```mermaid
graph TB
    subgraph "Docker Compose"
        A[crcon-web:8010]
        B[observer-service:8020]
        C[postgres:5432]
        D[redis:6379]
    end
    
    E[Nginx] --> A
    E --> B
    A --> C
    A --> D
    B --> A
```

## 文件存储结构

```mermaid
graph TB
    subgraph "项目根目录"
        A[data/]
        B[rcon/]
        C[rcongui/]
    end
    
    subgraph "数据目录"
        A1[replays/<br/>录像文件]
        A2[player_sessions.db<br/>会话数据库]
        A3[charts/<br/>图表缓存]
    end
    
    subgraph "后端代码"
        B1[native_console.py]
        B2[observer_service.py]
        B3[qq_bot_service.py]
    end
    
    subgraph "前端代码"
        C1[tools/native-console/]
        C2[tools/map-recorder/]
        C3[tools/stats-query/]
    end
    
    A --> A1
    A --> A2
    A --> A3
    B --> B1
    B --> B2
    B --> B3
    C --> C1
    C --> C2
    C --> C3
```

## 安全架构

```mermaid
graph TB
    subgraph "认证层"
        A[用户登录]
        B[Session 验证]
        C[API Token]
    end
    
    subgraph "授权层"
        D[权限检查]
        E[角色管理]
    end
    
    subgraph "数据层"
        F[输入验证]
        G[SQL 注入防护]
        H[XSS 防护]
    end
    
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
```

## 性能优化策略

```mermaid
graph LR
    subgraph "缓存策略"
        A[Redis 缓存<br/>排行榜数据]
        B[前端缓存<br/>地图瓦片]
    end
    
    subgraph "数据库优化"
        C[SQLite 索引<br/>玩家 ID]
        D[PostgreSQL 连接池]
    end
    
    subgraph "异步处理"
        E[WebSocket 推送<br/>非阻塞]
        F[后台采集器<br/>独立线程]
    end
    
    A --> B
    C --> D
    E --> F
```

---

**文档版本**: v1.0  
**创建时间**: 2026-03-16  
**维护者**: CRCON 增强版团队
