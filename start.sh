#!/usr/bin/env bash
#=============================================================================
#  HLL CRCON One-Click Startup Script (Linux)
#  HLL CRCON 一键启动脚本 (Linux)
#
#  Usage / 用法:
#    ./start.sh              # Load .env config and start / 加载 .env 配置并启动
#    ./start.sh --docker     # Force Docker mode / 强制 Docker 模式
#    ./start.sh --native     # Force native mode / 强制原生模式
#    ./start.sh --stop       # Stop all services / 停止所有服务
#    ./start.sh --restart    # Restart all services / 重启所有服务
#    ./start.sh --status     # Show service status / 查看服务状态
#    ./start.sh --generate-proxy # Generate nginx config / 生成 nginx 反向代理配置
#    ./start.sh --backup [file]   # Create backup / 创建备份
#    ./start.sh --restore <file>  # Restore backup / 恢复备份
#    ./start.sh --help       # Show help / 显示帮助
#=============================================================================

set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/.env"
LOGS_DIR=""
PIDFILE_DIR="${SCRIPT_DIR}/.pids"
VENV_DIR="${SCRIPT_DIR}/venv"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log_info()  { echo -e "${GREEN}[INFO]${NC}  $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_step()  { echo -e "${CYAN}[====]${NC} $1"; }

reset_managed_env() {
    local base_keys=(
        DEPLOY_MODE
        HLL_HOST
        HLL_PORT
        HLL_PASSWORD
        HLL_DB_HOST
        HLL_DB_HOST_PORT
        HLL_DB_NAME
        HLL_DB_USER
        HLL_DB_PASSWORD
        HLL_REDIS_HOST
        HLL_REDIS_HOST_PORT
        HLL_REDIS_DB
        RCONWEB_PORT
        RCONWEB_PORT_HTTPS
        PUBLIC_STATS_PORT
        PUBLIC_STATS_PORT_HTTPS
        SERVER_NUMBER
        FRONTEND_MODE
        FRONTEND_DEV_PORT
        DOMAINS
        USE_X_FORWARDED_HOST
        PUBLIC_BASE_URL
        SOCIAL_AUTH_BASE_URL
        QQ_AUTH_APPID
        QQ_AUTH_APPKEY
        QQ_AUTH_API_BASE
        QQ_AUTH_PROVIDER
        PROXY_BASE_DOMAIN
        PROXY_OUTPUT_DIR
        SERVER_DOMAIN
        SENTRY_DSN
        GTX_SERVER_NAME_CHANGE_USERNAME
        GTX_SERVER_NAME_CHANGE_PASSWORD
    )
    local multi_keys=(
        HLL_HOST
        HLL_PORT
        HLL_PASSWORD
        SERVER_NUMBER
        HLL_REDIS_DB
        RCONWEB_PORT
        RCONWEB_PORT_HTTPS
        PUBLIC_STATS_PORT
        PUBLIC_STATS_PORT_HTTPS
        SENTRY_DSN
        GTX_SERVER_NAME_CHANGE_USERNAME
        GTX_SERVER_NAME_CHANGE_PASSWORD
        SERVER_DOMAIN
        PUBLIC_BASE_URL
        SOCIAL_AUTH_BASE_URL
        QQ_AUTH_APPID
        QQ_AUTH_APPKEY
        QQ_AUTH_API_BASE
        QQ_AUTH_PROVIDER
    )
    local key i
    for key in "${base_keys[@]}"; do
        unset "$key"
    done
    for i in $(seq 2 10); do
        for key in "${multi_keys[@]}"; do
            unset "${key}_${i}"
        done
    done
}

get_seed_admin_username() {
    if [ -n "${DEFAULT_ADMIN_USERNAME:-}" ]; then
        printf '%s\n' "${DEFAULT_ADMIN_USERNAME}"
    else
        printf '%s\n' "admin"
    fi
}

get_seed_admin_password_hint() {
    if [ -n "${DEFAULT_ADMIN_PASSWORD:-}" ]; then
        printf '%s\n' "<configured in .env>"
    else
        printf '%s\n' "admin"
    fi
}

apply_docker_service_defaults() {
    [ "${DEPLOY_MODE}" = "docker" ] || return 0

    case "${HLL_DB_HOST:-}" in
        ""|localhost|127.0.0.1|::1)
            export HLL_DB_HOST=postgres
            export HLL_DB_HOST_PORT=5432
            ;;
    esac

    case "${HLL_REDIS_HOST:-}" in
        ""|localhost|127.0.0.1|::1)
            export HLL_REDIS_HOST=redis
            export HLL_REDIS_HOST_PORT=6379
            ;;
    esac
}

new_docker_compose_env_file() {
    if [ "${DEPLOY_MODE}" != "docker" ]; then
        printf '%s\n' "$CONFIG_FILE"
        return 0
    fi

    local temp_env_file
    temp_env_file="$(mktemp "${TMPDIR:-/tmp}/hll-crcon-docker.XXXXXX.env")"

    local line key value
    while IFS= read -r line; do
        [[ "$line" =~ ^[[:space:]]*# ]] && continue
        [[ -z "${line//[[:space:]]/}" ]] && continue
        key="${line%%=*}"
        key="$(printf '%s' "$key" | xargs)"
        [ -z "$key" ] && continue
        value="${!key-}"
        printf '%s=%s\n' "$key" "$value" >> "$temp_env_file"
    done < "$CONFIG_FILE"

    for key in HLL_DB_URL HLL_REDIS_URL HLL_REDIS_PORT; do
        if grep -q "^${key}=" "$temp_env_file"; then
            continue
        fi
        value="${!key-}"
        [ -n "$value" ] && printf '%s=%s\n' "$key" "$value" >> "$temp_env_file"
    done

    printf '%s\n' "$temp_env_file"
}

#=============================================================================
# Load configuration / 加载配置
#=============================================================================
load_config() {
    if [ ! -f "$CONFIG_FILE" ]; then
        if [ -f "${SCRIPT_DIR}/config.env" ]; then
            log_warn ".env not found, copying from config.env template"
            log_warn ".env 文件未找到，从 config.env 模板复制"
            cp "${SCRIPT_DIR}/config.env" "$CONFIG_FILE"
        else
            log_error "No configuration file found! Create .env from config.env first."
            log_error "未找到配置文件！请先从 config.env 创建 .env"
            exit 1
        fi
    fi

    reset_managed_env

    # Export all non-comment, non-empty lines
    # Always set from .env file (ensures clean state on re-runs in same shell)
    # .env 文件始终为准（确保同一 shell 中重启时状态正确）
    set -a
    while IFS='=' read -r key value; do
        # Skip comments and empty lines
        [[ "$key" =~ ^[[:space:]]*# ]] && continue
        [[ -z "$key" ]] && continue
        key=$(echo "$key" | xargs)
        export "$key"="$value"
    done < <(grep -v '^\s*#' "$CONFIG_FILE" | grep -v '^\s*$')
    set +a

    apply_docker_service_defaults

    # Derived values
    export HLL_DB_URL="postgresql://${HLL_DB_USER}:${HLL_DB_PASSWORD}@${HLL_DB_HOST}:${HLL_DB_HOST_PORT}/${HLL_DB_NAME}"
    export HLL_REDIS_URL="redis://${HLL_REDIS_HOST}:${HLL_REDIS_HOST_PORT}/${HLL_REDIS_DB}"
    # Code expects HLL_REDIS_PORT (docker-compose maps HLL_REDIS_HOST_PORT -> HLL_REDIS_PORT)
    export HLL_REDIS_PORT="${HLL_REDIS_HOST_PORT}"
    export PYTHONPATH="${SCRIPT_DIR}"
    export DJANGO_SETTINGS_MODULE="rconweb.settings"

    # Resolve LOGGING_PATH to absolute path (relative paths break in subprocesses)
    if [ -n "$LOGGING_PATH" ]; then
        case "$LOGGING_PATH" in
            /*) LOGS_DIR="$LOGGING_PATH" ;;
            *)  LOGS_DIR="${SCRIPT_DIR}/${LOGGING_PATH}" ;;
        esac
    else
        LOGS_DIR="${SCRIPT_DIR}/logs"
    fi
    export LOGGING_PATH="$LOGS_DIR"
    mkdir -p "$LOGS_DIR" "$PIDFILE_DIR"
}

#=============================================================================
# Dependency checks / 依赖检查
#=============================================================================
check_command() {
    if ! command -v "$1" &>/dev/null; then
        log_error "$1 is not installed. / $1 未安装。"
        return 1
    fi
    return 0
}

get_python_cmd() {
    if [ -x "${VENV_DIR}/bin/python" ]; then
        printf '%s\n' "${VENV_DIR}/bin/python"
        return 0
    fi
    if [ -n "${PYTHON_EXE:-}" ]; then
        if [ -x "$PYTHON_EXE" ] || [ -f "$PYTHON_EXE" ]; then
            printf '%s\n' "$PYTHON_EXE"
            return 0
        fi
        if command -v "$PYTHON_EXE" &>/dev/null; then
            printf '%s\n' "$PYTHON_EXE"
            return 0
        fi
    fi
    if command -v python3 &>/dev/null; then
        printf '%s\n' "python3"
        return 0
    fi
    if command -v python &>/dev/null; then
        printf '%s\n' "python"
        return 0
    fi
    return 1
}

get_pip_cmd() {
    if [ -x "${VENV_DIR}/bin/pip" ]; then
        printf '%s\n' "${VENV_DIR}/bin/pip"
        return 0
    fi
    if [ -n "${PIP_EXE:-}" ]; then
        if [ -x "$PIP_EXE" ] || [ -f "$PIP_EXE" ]; then
            printf '%s\n' "$PIP_EXE"
            return 0
        fi
        if command -v "$PIP_EXE" &>/dev/null; then
            printf '%s\n' "$PIP_EXE"
            return 0
        fi
    fi
    if command -v pip3 &>/dev/null; then
        printf '%s\n' "pip3"
        return 0
    fi
    if command -v pip &>/dev/null; then
        printf '%s\n' "pip"
        return 0
    fi
    return 1
}

check_native_deps() {
    log_step "Checking dependencies / 检查依赖..."
    local missing=0
    local py_cmd=""
    local pip_cmd=""

    py_cmd="$(get_python_cmd)" || { log_error "Python 3.11+ required / 需要 Python 3.11+"; missing=1; }
    pip_cmd="$(get_pip_cmd)" || { log_error "pip required / 需要 pip"; missing=1; }
    check_command git || { log_error "git is required (some dependencies use git+https://) / 需要 git（部分依赖使用 git+https://）"; missing=1; }
    check_command node || { log_warn "Node.js not found, frontend will not be available / Node.js 未找到，前端不可用"; }
    check_command npm  || { log_warn "npm not found, frontend will not be available / npm 未找到，前端不可用"; }

    if [ $missing -eq 1 ]; then
        log_error "Missing required dependencies. Please install them first."
        log_error "缺少必要依赖，请先安装。"
        exit 1
    fi

    # Python version check
    local pyver
    pyver=$("$py_cmd" --version 2>/dev/null)
    log_info "Python: $pyver"
    local pyver_short
    pyver_short=$("$py_cmd" -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
    local pymajor="${pyver_short%%.*}"
    local pyminor="${pyver_short##*.}"
    if [ "$pymajor" -lt 3 ] || { [ "$pymajor" -eq 3 ] && [ "$pyminor" -lt 11 ]; }; then
        log_error "Python 3.11+ required, found ${pyver_short} / 需要 Python 3.11+，当前为 ${pyver_short}"
        exit 1
    fi
    if command -v node &>/dev/null; then
        log_info "Node.js: $(node --version)"
    fi
}

check_docker_deps() {
    log_step "Checking Docker dependencies / 检查 Docker 依赖..."
    check_command docker || { log_error "Docker is not installed / Docker 未安装"; exit 1; }
    check_command docker-compose 2>/dev/null || docker compose version &>/dev/null || {
        log_error "Docker Compose is not installed / Docker Compose 未安装"
        exit 1
    }
    log_info "Docker: $(docker --version)"

    # Verify the daemon is actually reachable (not just the CLI)
    # 验证 Docker daemon 是否真正可用，而不仅仅是 CLI
    if ! docker info &>/dev/null; then
        log_error "Docker daemon is not running. Please start Docker Desktop (or the Docker service) first."
        log_error "Docker daemon 未运行，请先启动 Docker Desktop 或 Docker 服务。"
        exit 1
    fi
}

#=============================================================================
# Connectivity checks / 连接检查
#=============================================================================
check_redis() {
    log_info "Checking Redis at ${HLL_REDIS_HOST}:${HLL_REDIS_HOST_PORT}..."
    if command -v redis-cli &>/dev/null; then
        if redis-cli -h "$HLL_REDIS_HOST" -p "$HLL_REDIS_HOST_PORT" ping 2>/dev/null | grep -q PONG; then
            log_info "Redis: OK"
            return 0
        fi
    fi
    # Fallback: try with Python
    local py_cmd
    py_cmd="$(get_python_cmd)" || { log_warn "Cannot check Redis without Python"; return 0; }
    "$py_cmd" -c "
import redis, sys
try:
    r = redis.Redis(host='${HLL_REDIS_HOST}', port=${HLL_REDIS_HOST_PORT}, db=${HLL_REDIS_DB})
    r.ping()
    print('Redis: OK')
except Exception as e:
    print(f'Redis connection failed: {e}', file=sys.stderr)
    sys.exit(1)
" 2>/dev/null && return 0

    log_error "Cannot connect to Redis at ${HLL_REDIS_HOST}:${HLL_REDIS_HOST_PORT}"
    log_error "无法连接到 Redis ${HLL_REDIS_HOST}:${HLL_REDIS_HOST_PORT}"
    log_error "Please ensure Redis is running. / 请确保 Redis 正在运行。"
    return 1
}

check_postgres() {
    log_info "Checking PostgreSQL at ${HLL_DB_HOST}:${HLL_DB_HOST_PORT}..."
    if command -v pg_isready &>/dev/null; then
        if pg_isready -h "$HLL_DB_HOST" -p "$HLL_DB_HOST_PORT" -U "$HLL_DB_USER" -d "$HLL_DB_NAME" &>/dev/null; then
            log_info "PostgreSQL: OK"
            return 0
        fi
    fi
    # Fallback: try with Python
    local py_cmd
    py_cmd="$(get_python_cmd)" || { log_warn "Cannot check PostgreSQL without Python"; return 0; }
    "$py_cmd" -c "
import sys
try:
    import psycopg2
    conn = psycopg2.connect(host='${HLL_DB_HOST}', port=${HLL_DB_HOST_PORT},
                            user='${HLL_DB_USER}', password='${HLL_DB_PASSWORD}',
                            dbname='${HLL_DB_NAME}')
    conn.close()
    print('PostgreSQL: OK')
except Exception as e:
    print(f'PostgreSQL connection failed: {e}', file=sys.stderr)
    sys.exit(1)
" 2>/dev/null && return 0

    log_error "Cannot connect to PostgreSQL at ${HLL_DB_HOST}:${HLL_DB_HOST_PORT}"
    log_error "无法连接到 PostgreSQL ${HLL_DB_HOST}:${HLL_DB_HOST_PORT}"
    log_error "Please ensure PostgreSQL is running and the database '${HLL_DB_NAME}' exists."
    log_error "请确保 PostgreSQL 正在运行且数据库 '${HLL_DB_NAME}' 已创建。"
    return 1
}

#=============================================================================
# Install Python deps / 安装 Python 依赖
#=============================================================================
install_python_deps() {
    log_step "Installing Python dependencies / 安装 Python 依赖..."
    local py_cmd=""
    local pip_cmd=""

    py_cmd="$(get_python_cmd)" || {
        log_error "Python 3.11+ required / 需要 Python 3.11+"
        exit 1
    }

    if [ ! -d "$VENV_DIR" ]; then
        log_info "Creating virtual environment / 创建虚拟环境..."
        "$py_cmd" -m venv "$VENV_DIR"
    fi
    source "${VENV_DIR}/bin/activate"
    pip_cmd="$(get_pip_cmd)" || {
        log_error "pip required / 需要 pip"
        exit 1
    }

    # Use Chinese PyPI mirror for faster downloads in China / 使用国内镜像加速
    PIP_MIRROR="https://pypi.tuna.tsinghua.edu.cn/simple"
    PIP_TRUSTED="pypi.tuna.tsinghua.edu.cn"

    local actual_req="${SCRIPT_DIR}/requirements.txt"

    # If GITHUB_PROXY is set, rewrite git+https://github.com URLs
    # 如果设置了 GITHUB_PROXY，替换 git+https://github.com 地址
    if [ -n "$GITHUB_PROXY" ]; then
        log_info "Using GitHub proxy: $GITHUB_PROXY / 使用 GitHub 代理"
        sed "s|git+https://github\.com/|git+${GITHUB_PROXY}/https://github.com/|g" \
            "${SCRIPT_DIR}/requirements.txt" > "${SCRIPT_DIR}/requirements_proxy.txt"
        actual_req="${SCRIPT_DIR}/requirements_proxy.txt"
    fi

    "$pip_cmd" install -r "$actual_req" \
        -i "$PIP_MIRROR" --trusted-host "$PIP_TRUSTED" 2>&1 | tail -10
    if [ $? -ne 0 ]; then
        log_warn "Retrying without mirror/proxy... / 尝试不使用镜像和代理重试..."
        "$pip_cmd" install -r "${SCRIPT_DIR}/requirements.txt" 2>&1 | tail -10
    fi
    "$pip_cmd" install gunicorn daphne \
        -i "$PIP_MIRROR" --trusted-host "$PIP_TRUSTED" --quiet 2>&1 | tail -2

    # Clean up temp file
    rm -f "${SCRIPT_DIR}/requirements_proxy.txt"
    log_info "Python dependencies installed / Python 依赖安装完成"
}

#=============================================================================
# Install Frontend deps / 安装前端依赖
#=============================================================================
install_frontend_deps() {
    if [ "$FRONTEND_MODE" = "skip" ]; then
        return 0
    fi
    if ! command -v npm &>/dev/null; then
        log_warn "npm not found, skipping frontend / npm 未找到，跳过前端"
        FRONTEND_MODE="skip"
        return 0
    fi

    log_step "Installing frontend dependencies / 安装前端依赖..."
    # Configure npm mirror for China / 配置国内 npm 镜像
    npm config set registry https://registry.npmmirror.com 2>/dev/null
    (cd "${SCRIPT_DIR}/rcongui" && npm install 2>&1 | tail -5)
    log_info "Frontend dependencies installed / 前端依赖安装完成"
}

#=============================================================================
# Database migration / 数据库迁移
#=============================================================================
run_migrations() {
    log_step "Running database migrations / 运行数据库迁移..."

    # Alembic migrations (SQLAlchemy models)
    (cd "$SCRIPT_DIR" && alembic upgrade head 2>&1 | tail -5)

    # Django migrations
    (cd "${SCRIPT_DIR}/rconweb" && python manage.py makemigrations --no-input 2>&1 | tail -3)
    (cd "${SCRIPT_DIR}/rconweb" && python manage.py migrate --noinput 2>&1 | tail -3)

    log_info "Database migrations completed / 数据库迁移完成"
}

#=============================================================================
# Seed initial data / 初始化数据
#=============================================================================
seed_data() {
    log_step "Seeding initial data / 初始化数据..."

    python -m rcon.user_config.seed_db 2>&1 | tail -3

    if [ -z "$DONT_SEED_ADMIN_USER" ]; then
        log_info "Creating seeded admin user ($(get_seed_admin_username)) / 创建预置管理员用户 ($(get_seed_admin_username))"
        (cd "${SCRIPT_DIR}/rconweb" && DEFAULT_ADMIN_USERNAME="${DEFAULT_ADMIN_USERNAME:-admin}" DEFAULT_ADMIN_PASSWORD="${DEFAULT_ADMIN_PASSWORD:-admin}" python manage.py shell <<'PY'
from django.contrib.auth.models import User

import os

username = os.environ.get("DEFAULT_ADMIN_USERNAME") or "admin"
password = os.environ.get("DEFAULT_ADMIN_PASSWORD") or "admin"

if not User.objects.filter(username=username).first():
    User.objects.create_superuser(username, 'admin@example.com', password)
    print(f'Seeded admin user: {username}')
else:
    print(f'Admin user already exists: {username}')
PY
        )
    fi
}

#=============================================================================
# Build frontend / 构建前端
#=============================================================================
build_frontend() {
    if [ "$FRONTEND_MODE" != "build" ]; then
        return 0
    fi
    log_step "Building frontend / 构建前端..."
    # Vite uses loadEnv() which reads from .env files, not process.env
    echo "REACT_APP_API_URL=/api/" > "${SCRIPT_DIR}/rcongui/.env.production"
    (cd "${SCRIPT_DIR}/rcongui" && npm run build 2>&1 | tail -10)

    # Copy to Django frontend dir
    local frontend_dir="${SCRIPT_DIR}/static/frontend"
    mkdir -p "$frontend_dir"
    if [ -d "${SCRIPT_DIR}/rcongui/dist" ]; then
        rm -rf "${frontend_dir}"/*
        cp -r "${SCRIPT_DIR}/rcongui/dist/." "$frontend_dir/"
        log_info "Frontend built and copied / 前端构建并复制完成"
    else
        log_warn "Frontend build output not found / 前端构建产物未找到"
    fi

    # Collect Django static files
    (cd "${SCRIPT_DIR}/rconweb" && python manage.py collectstatic --noinput 2>&1 | tail -3)
}

#=============================================================================
# Start a single server instance (backend + workers)
# 启动单个服务器实例（后端 + 工作进程）
#=============================================================================
start_server_instance() {
    local srv_num="$1"
    local hll_host="$2"
    local hll_port="$3"
    local hll_password="$4"
    local redis_db="$5"
    local rconweb_port="$6"
    local daphne_port="$7"
    local pid_prefix="s${srv_num}"

    log_step "Starting Server ${srv_num} (${hll_host}:${hll_port}) on port ${rconweb_port}..."

    # Set environment for this server instance
    export SERVER_NUMBER="$srv_num"
    export HLL_HOST="$hll_host"
    export HLL_PORT="$hll_port"
    export HLL_PASSWORD="$hll_password"
    export HLL_REDIS_DB="$redis_db"
    export RCONWEB_PORT="$rconweb_port"
    export HLL_REDIS_URL="redis://${HLL_REDIS_HOST}:${HLL_REDIS_HOST_PORT}/${redis_db}"

    # Register API key (for server discovery)
    export LOGGING_FILENAME="api_${srv_num}.log"
    (cd "$SCRIPT_DIR" && python manage.py register_api 2>&1 | tail -3)

    # Start Daphne (WebSocket)
    log_info "  Daphne (WebSocket) on port ${daphne_port}..."
    (cd "${SCRIPT_DIR}/rconweb" && daphne -b 0.0.0.0 -p "$daphne_port" rconweb.asgi:application \
        >> "${LOGS_DIR}/daphne_${srv_num}.log" 2>&1) &
    echo $! > "${PIDFILE_DIR}/${pid_prefix}_daphne.pid"
    log_info "  [OK] Daphne (PID $!)"

    # Start Gunicorn (HTTP API server)
    log_info "  Gunicorn on port ${rconweb_port}..."
    (cd "${SCRIPT_DIR}/rconweb" && gunicorn \
        --preload \
        --pid "${PIDFILE_DIR}/${pid_prefix}_gunicorn.pid" \
        -w "${NB_API_WORKERS:-1}" \
        -k gthread \
        --threads "${NB_API_THREADS:-8}" \
        -t 120 \
        -b "0.0.0.0:${rconweb_port}" \
        --access-logfile "${LOGS_DIR}/gunicorn_access_${srv_num}.log" \
        --error-logfile "${LOGS_DIR}/gunicorn_error_${srv_num}.log" \
        rconweb.wsgi:application) &
    echo $! > "${PIDFILE_DIR}/${pid_prefix}_gunicorn_wrapper.pid"
    log_info "  [OK] Gunicorn (PID $!)"

    # --- Background workers ---
    local root_manage="${SCRIPT_DIR}/manage.py"

    start_worker() {
        local name="$1"
        local command="$2"
        shift 2
        local log_filename="${name}_${srv_num}.log"

        LOGGING_FILENAME="$log_filename" \
        python "$root_manage" $command "$@" \
            >> "${LOGS_DIR}/${log_filename}" 2>&1 &
        echo $! > "${PIDFILE_DIR}/${pid_prefix}_worker_${name}.pid"
        log_info "  [OK] $name (PID $!)"
    }

    # Core workers
    start_worker "log_event_loop" "log_loop"
    start_worker "log_stream" "log_stream"
    start_worker "log_recorder" "log_recorder" "-i" "10"
    start_worker "live_stats" "live_stats_loop"

    # Automation workers
    start_worker "broadcasts" "broadcast_loop"
    start_worker "auto_settings" "auto_settings"
    start_worker "routines" "routines"

    COMMANDS_LOGLEVEL=CRITICAL LOGGING_LEVEL=INFO \
    LOGGING_FILENAME="automod_${srv_num}.log" \
    python "$root_manage" automod \
        >> "${LOGS_DIR}/automod_${srv_num}.log" 2>&1 &
    echo $! > "${PIDFILE_DIR}/${pid_prefix}_worker_automod.pid"
    log_info "  [OK] automod (PID $!)"

    start_worker "blacklists" "blacklists"

    # VIP / Player management workers
    start_worker "expiring_vips" "expiring_vips"
    start_worker "seed_vip" "seed_vip"
    start_worker "watch_killrate" "watch_killrate"

    # Scoreboard
    LOGGING_FILENAME="scoreboard_${srv_num}.log" \
    python -m rcon.scoreboard \
        >> "${LOGS_DIR}/scoreboard_${srv_num}.log" 2>&1 &
    echo $! > "${PIDFILE_DIR}/${pid_prefix}_worker_scoreboard.pid"
    log_info "  [OK] scoreboard (PID $!)"

    # RQ Worker
    if command -v rq &>/dev/null; then
        LOGGING_FILENAME="workers_${srv_num}.log" \
        rq worker --with-scheduler -u "$HLL_REDIS_URL" \
            >> "${LOGS_DIR}/rq_worker_${srv_num}.log" 2>&1 &
        echo $! > "${PIDFILE_DIR}/${pid_prefix}_worker_rq.pid"
        log_info "  [OK] rq worker (PID $!)"
    else
        LOGGING_FILENAME="workers_${srv_num}.log" \
        python -m rq.cli worker --with-scheduler -u "$HLL_REDIS_URL" \
            >> "${LOGS_DIR}/rq_worker_${srv_num}.log" 2>&1 &
        echo $! > "${PIDFILE_DIR}/${pid_prefix}_worker_rq.pid"
        log_info "  [OK] rq worker (PID $!)"
    fi

    log_info "Server ${srv_num} fully started / 服务器 ${srv_num} 全部启动完成"
}

#=============================================================================
# Start frontend dev server / 启动前端开发服务器
#=============================================================================
start_frontend_dev() {
    if [ "$FRONTEND_MODE" != "dev" ]; then
        return 0
    fi
    log_step "Starting frontend dev server / 启动前端开发服务器..."
    (cd "${SCRIPT_DIR}/rcongui" && \
        VITE_CRCON_SERVER_URL="http://localhost:${RCONWEB_PORT:-8010}" \
        npm run dev -- --port "${FRONTEND_DEV_PORT:-3000}" \
        >> "${LOGS_DIR}/frontend_dev.log" 2>&1) &
    echo $! > "${PIDFILE_DIR}/frontend.pid"
    log_info "Frontend dev server at http://localhost:${FRONTEND_DEV_PORT:-3000}"
}

get_compose_file() {
    local has_extra=0
    local i
    for i in $(seq 2 10); do
        local host_var="HLL_HOST_${i}"
        if [ -n "${!host_var}" ]; then
            has_extra=1
            break
        fi
    done

    if [ "$has_extra" -eq 1 ] && [ -f "${SCRIPT_DIR}/docker-templates/ten-servers.yaml" ]; then
        echo "${SCRIPT_DIR}/docker-templates/ten-servers.yaml"
        return 0
    fi

    if [ -f "${SCRIPT_DIR}/docker-templates/one-server-unified.yaml" ]; then
        echo "${SCRIPT_DIR}/docker-templates/one-server-unified.yaml"
    else
        echo "${SCRIPT_DIR}/docker-templates/one-server.yaml"
    fi
}

get_server_domain() {
    local srv_num="$1"
    local explicit_var="SERVER_DOMAIN"
    if [ "$srv_num" != "1" ]; then
        explicit_var="SERVER_DOMAIN_${srv_num}"
    fi

    local explicit="${!explicit_var}"
    if [ -n "$explicit" ]; then
        printf '%s\n' "$explicit"
        return 0
    fi

    if [ -z "$PROXY_BASE_DOMAIN" ]; then
        return 0
    fi

    if [ "$srv_num" = "1" ]; then
        printf 'rcon.%s\n' "$PROXY_BASE_DOMAIN"
    else
        printf 'rcon%s.%s\n' "$srv_num" "$PROXY_BASE_DOMAIN"
    fi
}

generate_proxy_config() {
    local output_dir="${PROXY_OUTPUT_DIR:-./generated_proxy}"
    case "$output_dir" in
        /*) ;;
        *) output_dir="${SCRIPT_DIR}/${output_dir}" ;;
    esac
    mkdir -p "$output_dir"

    local output_file="${output_dir}/crcon.nginx.conf"
    cat > "$output_file" <<'EOF'
map $http_upgrade $connection_upgrade {
    default upgrade;
    '' close;
}

EOF

    local wrote=0
    local srv_num web_port domain i

    srv_num="${SERVER_NUMBER:-1}"
    web_port="${RCONWEB_PORT:-8010}"
    domain="$(get_server_domain "$srv_num")"
    if [ -n "$domain" ]; then
        cat >> "$output_file" <<EOF
# Server ${srv_num} -> http://127.0.0.1:${web_port}
server {
    listen 80;
    server_name ${domain};

    location / {
        proxy_pass http://127.0.0.1:${web_port};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
    }
}

EOF
        wrote=1
    else
        log_warn "No domain configured for server ${srv_num}, skipping proxy block"
    fi

    for i in $(seq 2 10); do
        local host_var="HLL_HOST_${i}"
        local web_var="RCONWEB_PORT_${i}"
        local srv_var="SERVER_NUMBER_${i}"
        [ -z "${!host_var}" ] && continue

        srv_num="${!srv_var:-$i}"
        web_port="${!web_var:-$((8009 + i))}"
        domain="$(get_server_domain "$srv_num")"
        if [ -z "$domain" ]; then
            log_warn "No domain configured for server ${srv_num}, skipping proxy block"
            continue
        fi

        cat >> "$output_file" <<EOF
# Server ${srv_num} -> http://127.0.0.1:${web_port}
server {
    listen 80;
    server_name ${domain};

    location / {
        proxy_pass http://127.0.0.1:${web_port};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
    }
}

EOF
        wrote=1
    done

    if [ "$wrote" -eq 0 ]; then
        log_warn "No proxy entries generated. Configure PROXY_BASE_DOMAIN or SERVER_DOMAIN first."
        return 1
    fi

    log_info "Generated nginx proxy config: ${output_file}"
}
invoke_backup_restore() {
    local action="$1"
    local archive_path="${2:-}"
    local tool_path="${SCRIPT_DIR}/tools/backup_restore.py"
    local py_cmd=""
    local compose_file=""

    py_cmd="$(get_python_cmd)" || {
        log_error "Python is required for backup and restore / 备份恢复需要 Python"
        exit 1
    }
    if [ ! -f "$tool_path" ]; then
        log_error "Backup helper not found: ${tool_path}"
        exit 1
    fi

    local args=("$tool_path" "$action" "--env-file" "$CONFIG_FILE")
    if [ "$DEPLOY_MODE" = "docker" ]; then
        compose_file="$(get_compose_file)"
        args+=("--docker-compose-file" "$compose_file")
    fi

    if [ "$action" = "backup" ] && [ -n "$archive_path" ]; then
        args+=("--output" "$archive_path")
    fi
    if [ "$action" = "restore" ]; then
        if [ -z "$archive_path" ]; then
            log_error "Restore requires a backup zip path / 恢复时必须提供备份 zip 路径"
            exit 1
        fi
        args+=("--input" "$archive_path")
    fi

    log_step "Running ${action} helper / 执行 ${action} 备份恢复工具..."
    "$py_cmd" "${args[@]}"
}

show_status() {
    log_step "Service status / 服务状态"

    local srv_num web_port domain i
    srv_num="${SERVER_NUMBER:-1}"
    web_port="${RCONWEB_PORT:-8010}"
    domain="$(get_server_domain "$srv_num")"
    if [ -n "$domain" ]; then
        log_info "Configured server ${srv_num}: http://localhost:${web_port} -> ${domain}"
    else
        log_info "Configured server ${srv_num}: http://localhost:${web_port}"
    fi

    for i in $(seq 2 10); do
        local host_var="HLL_HOST_${i}"
        local web_var="RCONWEB_PORT_${i}"
        local srv_var="SERVER_NUMBER_${i}"
        [ -z "${!host_var}" ] && continue
        srv_num="${!srv_var:-$i}"
        web_port="${!web_var:-$((8009 + i))}"
        domain="$(get_server_domain "$srv_num")"
        if [ -n "$domain" ]; then
            log_info "Configured server ${srv_num}: http://localhost:${web_port} -> ${domain}"
        else
            log_info "Configured server ${srv_num}: http://localhost:${web_port}"
        fi
    done

    local found_pid=0
    local pidfile pid name state
    for pidfile in "${PIDFILE_DIR}"/*.pid; do
        [ -f "$pidfile" ] || continue
        found_pid=1
        pid=$(cat "$pidfile")
        name=$(basename "$pidfile" .pid)
        state="stopped"
        if kill -0 "$pid" 2>/dev/null; then
            state="running"
        fi
        log_info "${name}: ${state}"
    done
    if [ "$found_pid" -eq 0 ]; then
        log_warn "No PID files found. Native services may not be running."
    fi

    if [ "$DEPLOY_MODE" = "docker" ] && command -v docker &>/dev/null; then
        local compose_file compose_env_file
        compose_file="$(get_compose_file)"
        compose_env_file="$(new_docker_compose_env_file)"
        log_info "Docker compose file: ${compose_file}"
        if docker compose version &>/dev/null; then
            docker compose --env-file "$compose_env_file" -f "$compose_file" ps
        elif command -v docker-compose &>/dev/null; then
            docker-compose --env-file "$compose_env_file" -f "$compose_file" ps
        fi
        if [ "$compose_env_file" != "$CONFIG_FILE" ]; then
            rm -f "$compose_env_file"
        fi
    fi
}

start_docker() {
    check_docker_deps
    local compose_file compose_env_file
    compose_file="$(get_compose_file)"
    compose_env_file="$(new_docker_compose_env_file)"

    log_step "Starting with Docker Compose / 使用 Docker Compose 启动..."
    log_info "Compose file: ${compose_file}"

    if docker compose version &>/dev/null; then
        docker compose --env-file "$compose_env_file" -f "$compose_file" up -d --build
    else
        docker-compose --env-file "$compose_env_file" -f "$compose_file" up -d --build
    fi
    local exit_code=$?
    if [ "$compose_env_file" != "$CONFIG_FILE" ]; then
        rm -f "$compose_env_file"
    fi
    if [ "$exit_code" -ne 0 ]; then
        log_error "Docker Compose startup failed (exit code ${exit_code})"
        exit "$exit_code"
    fi

    log_info "Docker services started / Docker 服务已启动"
    log_info "Panel URL: http://localhost:${RCONWEB_PORT:-8010}"
}

#=============================================================================
# Native mode startup / 原生模式启动
#=============================================================================
start_native() {
    check_native_deps
    install_python_deps

    # Activate venv
    source "${SCRIPT_DIR}/venv/bin/activate"

    check_redis || exit 1
    check_postgres || exit 1

    install_frontend_deps
    run_migrations
    seed_data
    build_frontend

    # --- Start Server 1 (always present) ---
    local srv1_num="${SERVER_NUMBER:-1}"
    local srv1_host="${HLL_HOST}"
    local srv1_port="${HLL_PORT}"
    local srv1_pass="${HLL_PASSWORD}"
    local srv1_redis="${HLL_REDIS_DB:-1}"
    local srv1_web="${RCONWEB_PORT:-8010}"
    start_server_instance "$srv1_num" "$srv1_host" "$srv1_port" "$srv1_pass" "$srv1_redis" "$srv1_web" "8001"

    # --- Scan for additional servers (_2 .. _10) ---
    for i in $(seq 2 10); do
        local host_var="HLL_HOST_${i}"
        local port_var="HLL_PORT_${i}"
        local pass_var="HLL_PASSWORD_${i}"
        local srvnum_var="SERVER_NUMBER_${i}"
        local redisdb_var="HLL_REDIS_DB_${i}"
        local webport_var="RCONWEB_PORT_${i}"

        local host="${!host_var}"
        [ -z "$host" ] && continue

        local port="${!port_var}"
        local pass="${!pass_var}"
        if [ -z "$port" ] || [ -z "$pass" ]; then
            log_warn "Server $i has HLL_HOST_$i but missing HLL_PORT_$i or HLL_PASSWORD_$i, skipping"
            continue
        fi

        local srv_num="${!srvnum_var:-$i}"
        local redis_db="${!redisdb_var:-$i}"
        local web_port="${!webport_var:-$((8009 + i))}"
        local daphne_port="$((8000 + i))"

        start_server_instance "$srv_num" "$host" "$port" "$pass" "$redis_db" "$web_port" "$daphne_port"
    done

    start_frontend_dev

    echo ""
    log_step "=========================================="
    log_step "  HLL CRCON started successfully!"
    log_step "  HLL CRCON 启动成功！"
    log_step "=========================================="
    echo ""
    if [ "$FRONTEND_MODE" = "dev" ]; then
        log_info "Frontend (dev):  http://localhost:${FRONTEND_DEV_PORT:-3000}"
    fi
    log_info "Server ${srv1_num}:  http://localhost:${srv1_web}  (${srv1_host}:${srv1_port})"
    for i in $(seq 2 10); do
        local host_var="HLL_HOST_${i}"
        local port_var="HLL_PORT_${i}"
        local srvnum_var="SERVER_NUMBER_${i}"
        local webport_var="RCONWEB_PORT_${i}"
        [ -z "${!host_var}" ] && continue
        log_info "Server ${!srvnum_var:-$i}:  http://localhost:${!webport_var:-$((8009 + i))}  (${!host_var}:${!port_var})"
    done
    if [ -z "$DONT_SEED_ADMIN_USER" ]; then
        log_info "Admin login:     $(get_seed_admin_username) / $(get_seed_admin_password_hint)"
    else
        log_info "Admin login:     auto-seed disabled (DONT_SEED_ADMIN_USER is set)"
    fi
    echo ""
    log_info "Logs: ${LOGS_DIR}/"
    log_info "Stop: ./start.sh --stop"
    echo ""

    # Wait for background processes
    wait
}

#=============================================================================
# Stop all services / 停止所有服务
#=============================================================================
stop_services() {
    log_step "Stopping all services / 停止所有服务..."

    for pidfile in "${PIDFILE_DIR}"/*.pid; do
        [ -f "$pidfile" ] || continue
        local pid
        pid=$(cat "$pidfile")
        local name
        name=$(basename "$pidfile" .pid)
        if kill -0 "$pid" 2>/dev/null; then
            log_info "Stopping $name (PID $pid)..."
            kill "$pid" 2>/dev/null
            sleep 1
            kill -9 "$pid" 2>/dev/null
        fi
        rm -f "$pidfile"
    done

    # Also try to stop Docker if it was used
    local compose_file
    compose_file="$(get_compose_file)"
    if [ -f "$compose_file" ]; then
        if command -v docker-compose &>/dev/null; then
            docker-compose -f "$compose_file" down 2>/dev/null
        elif command -v docker &>/dev/null; then
            docker compose -f "$compose_file" down 2>/dev/null
        fi
    fi

    log_info "All services stopped / 所有服务已停止"
}

#=============================================================================
# Help / 帮助
#=============================================================================
show_help() {
    echo "HLL CRCON Startup Script / HLL CRCON 启动脚本"
    echo ""
    echo "Usage / 用法:"
    echo "  ./start.sh              Start using .env config / 使用 .env 配置启动"
    echo "  ./start.sh --docker     Force Docker mode / 强制 Docker 模式"
    echo "  ./start.sh --native     Force native mode / 强制原生模式"
    echo "  ./start.sh --stop       Stop all services / 停止所有服务"
    echo "  ./start.sh --restart    Restart all services / 重启所有服务"
    echo "  ./start.sh --status     Show service status / 查看服务状态"
    echo "  ./start.sh --generate-proxy Generate nginx config / 生成 nginx 反向代理配置"
    echo "  ./start.sh --backup [file]  Create backup zip / 创建备份 zip"
    echo "  ./start.sh --restore <file> Restore backup zip / 恢复备份 zip"
    echo "  ./start.sh --help       Show this help / 显示帮助"
    echo ""
    echo "First time setup / 首次设置:"
    echo "  1. cp config.env .env"
    echo "  2. Edit .env with your settings / 编辑 .env 填写配置"
    echo "  3. ./start.sh"
}

#=============================================================================
# Main / 主入口
#=============================================================================
main() {
    echo ""
    echo "============================================"
    echo "  HLL CRCON Panel / 人间地狱 RCON 管理面板"
    echo "============================================"
    echo ""

    case "${1:-}" in
        --help|-h)
            show_help
            exit 0
            ;;
        --stop)
            load_config
            stop_services
            exit 0
            ;;
        --restart)
            load_config
            export RESTART_SERVICES=1
            ;;
        --status)
            load_config
            show_status
            exit 0
            ;;
        --generate-proxy)
            load_config
            generate_proxy_config
            exit 0
            ;;
        --backup)
            load_config
            invoke_backup_restore backup "${2:-}"
            exit $?
            ;;
        --restore)
            load_config
            invoke_backup_restore restore "${2:-}"
            exit $?
            ;;
        --docker)
            load_config
            export DEPLOY_MODE=docker
            ;;
        --native)
            load_config
            export DEPLOY_MODE=native
            ;;
        *)
            load_config
            ;;
    esac

    # Validate critical config
    if [ -z "$HLL_HOST" ] || [ -z "$HLL_PORT" ] || [ -z "$HLL_PASSWORD" ]; then
        log_error "HLL_HOST, HLL_PORT, and HLL_PASSWORD must be set in .env"
        log_error "请在 .env 中设置 HLL_HOST、HLL_PORT 和 HLL_PASSWORD"
        exit 1
    fi

    log_info "Deploy mode: ${DEPLOY_MODE}"
    log_info "Game server: ${HLL_HOST}:${HLL_PORT}"

    if [ "${RESTART_SERVICES:-0}" = "1" ]; then
        stop_services
    fi

    case "$DEPLOY_MODE" in
        docker)
            start_docker
            ;;
        native)
            start_native
            ;;
        *)
            log_error "Invalid DEPLOY_MODE: ${DEPLOY_MODE}. Use 'docker' or 'native'."
            log_error "无效的 DEPLOY_MODE: ${DEPLOY_MODE}。请使用 'docker' 或 'native'。"
            exit 1
            ;;
    esac
}

main "$@"
