# Hell Let Loose CRCON / 人间地狱 RCON 管理面板
基于 CRCON `v11.9.x` 基线升级的中文增强版本，保留中文化、多服务器与一键启动能力，并新增 QQ 第三方登录、反向代理配置生成与更完整的启停工具。
This is a Chinese-enhanced CRCON fork aligned to the `v11.9.x` upstream baseline, with bilingual UI, multi-server management, one-click startup, QQ social login, reverse-proxy config generation, and richer lifecycle tooling.

## 功能概览 / Highlights
- **✅ 已实现功能**：
  - **原生 RCON 控制台**：通过 Web API 直接发送原生 RCON 命令
    - 支持所有游戏服务器 RCON 命令（ban、kick、punish、say 等）
    - 支持命令历史、收藏、自动补全与多服务器筛选
    - 前端会跟随当前面板服务器编号选择目标服，后端按 `SERVER_NUMBER` / `SERVER_NUMBER_2..10` 解析实际连接配置
    - Django 已桥接 `POST /api/native_console/execute`、`GET /api/native_console/history`、`POST /api/native_console/favorite`、`GET /api/native_console/suggestions` 等接口
    - 提供 Web 页面 `/console` 与接口 `/api/native_console/*` 双重访问方式
  - **外部 API 集成**：可对接外部 HLL Manager API 统一管理
    - 支持连通性测试，并始终返回启用状态、目标地址与服务器编号，便于前端设置页展示
    - 支持 VIP 列表查询、添加与移除
    - 支持封禁列表查询、添加与移除
    - 支持击杀检测配置读取与更新
    - 提供设置页面 `/settings/external-api`，已接入面板导航
  - **多语言与导航对齐**：统一设置页、导航菜单与面包屑的国际化行为
    - 当前完整支持语言收敛为 `en` / `zh`
    - 全局语言设置页只展示已完整维护的语言选项，避免切换到未完成翻译
    - 控制台、外部 API 与相关设置页面的导航菜单、面包屑文案已与 i18n 资源保持一致
    - 原先残留的 `Manage` / `Game` / `CRCON APP` / `Detail` 等硬编码面包屑已补齐翻译键并接入路由
    - 应用启动时会主动读取服务端 `global_language`，并将语言入口收敛到设置页，跨标签页会继续跟随该全局语言配置
    - 设置页保存语言后会写回 `get_rcon_server_settings_config` 对应的服务端配置，刷新后仍会按服务端持久化语言恢复
    - 桌面侧边栏、移动端侧边栏与面包屑弹层现已统一复用同一套动态导航树，语言切换后可保持一致
    - 面包屑已兼容单个 React 节点、节点数组与空节点，避免路由 `handle.crumb` 返回结构不一致时触发 `map is not a function`
  - QQ 第三方登录
  - 反向代理配置生成
  - 多服务器管理与一键启动

- **🔥 规划中功能** (见 [doc/IMPLEMENTATION_PLAN.md](doc/IMPLEMENTATION_PLAN.md))：
  - 玩家位置地图录制与回放（基于 go-let-observer）
  - QQ 机器人战绩查询与查服（基于 HLL_QQ_BOT 重写）

## 系统要求 / Requirements
### 原生模式 / Native mode
- Python **3.11+**
- Node.js **18+** and npm
### Docker 模式 / Docker mode
- Docker **20+**
- `default.env`：偏 Docker / 多实例的完整默认配置
- `example.dev.env`：开发时手动导入环境变量用
Copy-Item config.env .env
```

如果只是先跑通一套演示环境，建议：

```powershell path=null start=null
Copy-Item example.demo.env .env
```

### 2. 填写最关键配置 / Fill the minimum required values
至少需要填写：

```ini path=null start=null
DEPLOY_MODE=native
HLL_HOST=你的游戏服务器IP
HLL_PORT=你的RCON端口
HLL_PASSWORD=你的RCON密码
RCONWEB_API_SECRET=改成随机长字符串
```

如果系统默认 Python 不是 3.11+，可以显式指定：

```ini path=null start=null
PYTHON_EXE=C:\Users\你的用户名\miniconda311-crcon\python.exe
PIP_EXE=C:\Users\你的用户名\miniconda311-crcon\Scripts\pip.exe
```

### 3. 国内环境建议 / China-friendly setup
仓库启动脚本已经尽量按国内网络环境处理：
- Python 依赖优先使用镜像站
- npm 可切换到国内镜像
- `GITHUB_PROXY` 可用于 GitHub 依赖加速

通常建议保留：

```ini path=null start=null
GITHUB_PROXY=https://jiashu.1win.eu.org
```

### 4. 启动 / Start
Windows:

```powershell path=null start=null
.\start.ps1
```

Linux:

```bash path=null start=null
chmod +x start.sh
./start.sh
```

### 5. 打开面板 / Access the panel
- 默认地址：`http://localhost:8010`
- 默认管理员：`admin / admin`
- 如果你在 `.env` 里设置了 `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD`，则首次启动会创建该自定义管理员

### 管理员账号种子 / Seeded admin account
默认情况下，首次启动会自动创建一个本地管理员账号。

```ini path=null start=null
DEFAULT_ADMIN_USERNAME=
DEFAULT_ADMIN_PASSWORD=
DONT_SEED_ADMIN_USER=
```

规则：
- 两个 `DEFAULT_ADMIN_*` 都留空时，默认账号是 `admin / admin`
- 只要 `DONT_SEED_ADMIN_USER` 留空，就会自动创建该管理员
- 如果将 `DONT_SEED_ADMIN_USER` 设为任意非空值，则**不会**自动创建本地管理员
- `DONT_SEED_ADMIN_USER` 只是一个“禁用开关”，**不是密码字段**

## 本地验证数据库与 Redis / Local validation with PostgreSQL + Redis
如果你只是本地验证后台和登录功能，不想手动安装 PostgreSQL / Redis，可以先起两个容器：

```powershell path=null start=null
docker run -d --name crcon-postgres-validation `
  -e POSTGRES_USER=rcon `
  -e POSTGRES_PASSWORD=rcon_password_change_me `
  -e POSTGRES_DB=rcon `
  -p 5432:5432 postgres:12-alpine

docker run -d --name crcon-redis-validation -p 6379:6379 redis:alpine
```

验证完停掉：

```powershell path=null start=null
docker rm -f crcon-postgres-validation crcon-redis-validation
```

## QQ 登录配置 / QQ social login
启用 QQ 登录需要配置：

```ini path=null start=null
QQ_AUTH_APPID=你的APPID
QQ_AUTH_APPKEY=你的APPKEY
QQ_AUTH_API_BASE=https://auth.cdn1.vip
QQ_AUTH_PROVIDER=qq
```

建议同时配置外部访问地址：

```ini path=null start=null
PUBLIC_BASE_URL=https://rcon.example.com
SOCIAL_AUTH_BASE_URL=https://rcon.example.com
DOMAINS=rcon.example.com
```

说明：
- 登录页会显示“使用 QQ 登录”
- 可以在 `设置 -> CRCON应用` 页面直接启用/禁用 QQ 登录策略
- 后端会在回调时自动创建 / 绑定本地 Django 用户
- 第三方账号映射保存在 `SocialAccount` 表

## 多服务器配置 / Multi-server setup
额外服务器使用 `_2` 到 `_10` 后缀：

```ini path=null start=null
HLL_HOST_2=192.168.1.100
HLL_PORT_2=27231
HLL_PASSWORD_2=server2_password
SERVER_NUMBER_2=2
HLL_REDIS_DB_2=2
RCONWEB_PORT_2=8011

HLL_HOST_3=192.168.1.101
HLL_PORT_3=27231
HLL_PASSWORD_3=server3_password
SERVER_NUMBER_3=3
HLL_REDIS_DB_3=3
RCONWEB_PORT_3=8012
```

每台服务器必须保证以下值唯一：
- `SERVER_NUMBER`
- `HLL_REDIS_DB`
- `RCONWEB_PORT`

## 反向代理配置 / Reverse proxy
如果你准备挂域名或 Nginx，推荐配置：

```ini path=null start=null
DOMAINS=rcon.example.com,rcon2.example.com
USE_X_FORWARDED_HOST=true
PROXY_BASE_DOMAIN=example.com
PROXY_OUTPUT_DIR=./generated_proxy
SERVER_DOMAIN=rcon.example.com
SERVER_DOMAIN_2=rcon2.example.com
```

然后生成示例 nginx 配置：

```powershell path=null start=null
.\start.ps1 -GenerateProxy
```

或：

```bash path=null start=null
./start.sh --generate-proxy
```

默认输出文件：

```text path=null start=null
generated_proxy/crcon.nginx.conf
```

## 启动脚本常用命令 / Common startup commands
### Windows

```powershell path=null start=null
.\start.ps1
.\start.ps1 -Mode native
.\start.ps1 -Mode docker
.\start.ps1 -Status
.\start.ps1 -Restart
.\start.ps1 -Stop
.\start.ps1 -GenerateProxy
```

### Linux

```bash path=null start=null
./start.sh
./start.sh --native
./start.sh --docker
./start.sh --status
./start.sh --restart
./start.sh --stop
./start.sh --generate-proxy
```

## Docker 模式说明 / Docker mode notes
- 单服默认优先使用 `docker-templates/one-server-unified.yaml`
- 多服时脚本会优先尝试 `docker-templates/ten-servers.yaml`
- `default.env` 更适合 Docker / 多实例配置

## 目录结构 / Project structure
```text path=null start=null
config.env
default.env
example.demo.env
example.dev.env
start.ps1
start.sh
rcon/
rconweb/
rcongui/
rcongui_public/
docker-templates/
alembic/
```

## 常见问题 / FAQ
### 1. 系统默认 Python 是 3.9，能跑吗？
不建议。项目要求 Python 3.11+。  
如果系统默认版本较低，请在 `.env` 中设置 `PYTHON_EXE` / `PIP_EXE`。

### 2. 前端构建报找不到 `vite`
先执行：

```powershell path=null start=null
npm --prefix .\rcongui install --registry https://registry.npmmirror.com
```

### 3. Django 校验时报 Redis / PostgreSQL 拒绝连接
说明本地依赖未启动，请先启动 PostgreSQL 和 Redis，或者用上面的 Docker 验证容器方案。

### 4. QQ 登录点了没有反应或回调失败
优先检查：
- `QQ_AUTH_APPID`
- `QQ_AUTH_APPKEY`
- `PUBLIC_BASE_URL`
- `SOCIAL_AUTH_BASE_URL`
- 反向代理是否正确传递 `Host` / `X-Forwarded-Proto`

## License
[MIT](LICENSE)

## 须知
上游仓库 [MarechJ/hll_rcon_tool](https://github.com/MarechJ/hll_rcon_tool) 
