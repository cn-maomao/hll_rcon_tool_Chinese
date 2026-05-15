#=============================================================================
#  HLL CRCON One-Click Startup Script (Windows PowerShell)
#  HLL CRCON 一键启动脚本 (Windows PowerShell)
#
#  Usage / 用法:
#    .\start.ps1              # Load .env config and start / 加载配置并启动
#    .\start.ps1 -Mode docker # Force Docker mode / 强制 Docker 模式
#    .\start.ps1 -Mode native # Force native mode / 强制原生模式
#    .\start.ps1 -Stop        # Stop all services / 停止所有服务
#    .\start.ps1 -Restart     # Restart all services / 重启所有服务
#    .\start.ps1 -Status      # Show service status / 查看服务状态
#    .\start.ps1 -GenerateProxy # Generate nginx config / 生成 nginx 反向代理配置
#    .\start.ps1 -BackupPath backups\latest.zip   # Create backup / 创建备份
#    .\start.ps1 -RestorePath backups\latest.zip  # Restore backup / 恢复备份
#    .\start.ps1 -Help        # Show help / 显示帮助
#=============================================================================

param(
    [ValidateSet("auto", "docker", "native")]
    [string]$Mode = "auto",
    [switch]$Stop,
    [switch]$Restart,
    [switch]$Status,
    [switch]$GenerateProxy,
    [string]$BackupPath,
    [string]$RestorePath,
    [switch]$Help
)

$ErrorActionPreference = "Continue"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigFile = Join-Path $ScriptDir ".env"
$PidDir = Join-Path $ScriptDir ".pids"
$LogsDir = ""

# ============================================================================
# Logging helpers
# ============================================================================
function Log-Info  { param([string]$Msg) Write-Host "[INFO]  $Msg" -ForegroundColor Green }
function Log-Warn  { param([string]$Msg) Write-Host "[WARN]  $Msg" -ForegroundColor Yellow }
function Log-Error { param([string]$Msg) Write-Host "[ERROR] $Msg" -ForegroundColor Red }
function Log-Step  { param([string]$Msg) Write-Host "[====] $Msg" -ForegroundColor Cyan }

# ============================================================================
# Show help / 显示帮助
# ============================================================================
function Show-Help {
    Write-Host "HLL CRCON Startup Script / HLL CRCON 启动脚本" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage / 用法:"
    Write-Host "  .\start.ps1                  Start using .env config / 使用 .env 配置启动"
    Write-Host "  .\start.ps1 -Mode docker     Force Docker mode / 强制 Docker 模式"
    Write-Host "  .\start.ps1 -Mode native     Force native mode / 强制原生模式"
    Write-Host "  .\start.ps1 -Stop            Stop all services / 停止所有服务"
    Write-Host "  .\start.ps1 -Restart         Restart services / 重启所有服务"
    Write-Host "  .\start.ps1 -Status          Show service status / 查看服务状态"
    Write-Host "  .\start.ps1 -GenerateProxy   Generate nginx config / 生成 nginx 反向代理配置"
    Write-Host "  .\start.ps1 -BackupPath [file]  Create backup zip / 创建备份 zip"
    Write-Host "  .\start.ps1 -RestorePath <file> Restore backup zip / 恢复备份 zip"
    Write-Host "  .\start.ps1 -Help            Show this help / 显示帮助"
    Write-Host ""
    Write-Host "First time setup / 首次设置:"
    Write-Host "  1. Copy-Item config.env .env"
    Write-Host "  2. Edit .env with your settings / 编辑 .env 填写配置"
    Write-Host "  3. .\start.ps1"
}

function Get-SeedAdminUsername {
    if ($env:DEFAULT_ADMIN_USERNAME -and $env:DEFAULT_ADMIN_USERNAME.Trim()) {
        return $env:DEFAULT_ADMIN_USERNAME.Trim()
    }
    return "admin"
}

function Get-SeedAdminPasswordHint {
    if ($env:DEFAULT_ADMIN_PASSWORD) {
        return "<configured in .env>"
    }
    return "admin"
}

function Reset-ManagedEnv {
    $baseKeys = @(
        "DEPLOY_MODE",
        "HLL_HOST",
        "HLL_PORT",
        "HLL_PASSWORD",
        "HLL_DB_HOST",
        "HLL_DB_HOST_PORT",
        "HLL_DB_NAME",
        "HLL_DB_USER",
        "HLL_DB_PASSWORD",
        "HLL_REDIS_HOST",
        "HLL_REDIS_HOST_PORT",
        "HLL_REDIS_DB",
        "RCONWEB_PORT",
        "RCONWEB_PORT_HTTPS",
        "PUBLIC_STATS_PORT",
        "PUBLIC_STATS_PORT_HTTPS",
        "SERVER_NUMBER",
        "FRONTEND_MODE",
        "FRONTEND_DEV_PORT",
        "DOMAINS",
        "USE_X_FORWARDED_HOST",
        "PUBLIC_BASE_URL",
        "SOCIAL_AUTH_BASE_URL",
        "QQ_AUTH_APPID",
        "QQ_AUTH_APPKEY",
        "QQ_AUTH_API_BASE",
        "QQ_AUTH_PROVIDER",
        "PROXY_BASE_DOMAIN",
        "PROXY_OUTPUT_DIR",
        "SERVER_DOMAIN",
        "SENTRY_DSN",
        "GTX_SERVER_NAME_CHANGE_USERNAME",
        "GTX_SERVER_NAME_CHANGE_PASSWORD"
    )
    foreach ($key in $baseKeys) {
        [Environment]::SetEnvironmentVariable($key, $null, "Process")
    }

    $multiServerKeys = @(
        "HLL_HOST",
        "HLL_PORT",
        "HLL_PASSWORD",
        "SERVER_NUMBER",
        "HLL_REDIS_DB",
        "RCONWEB_PORT",
        "RCONWEB_PORT_HTTPS",
        "PUBLIC_STATS_PORT",
        "PUBLIC_STATS_PORT_HTTPS",
        "SENTRY_DSN",
        "GTX_SERVER_NAME_CHANGE_USERNAME",
        "GTX_SERVER_NAME_CHANGE_PASSWORD",
        "SERVER_DOMAIN",
        "PUBLIC_BASE_URL",
        "SOCIAL_AUTH_BASE_URL",
        "QQ_AUTH_APPID",
        "QQ_AUTH_APPKEY",
        "QQ_AUTH_API_BASE",
        "QQ_AUTH_PROVIDER"
    )
    for ($i = 2; $i -le 10; $i++) {
        foreach ($prefix in $multiServerKeys) {
            [Environment]::SetEnvironmentVariable("${prefix}_$i", $null, "Process")
        }
    }
}

function Apply-DockerServiceDefaults {
    if ($env:DEPLOY_MODE -ne "docker") { return }

    $dbHost = if ($env:HLL_DB_HOST) { $env:HLL_DB_HOST.Trim() } else { "" }
    if ($dbHost -eq "" -or $dbHost -in @("localhost", "127.0.0.1", "::1")) {
        $env:HLL_DB_HOST = "postgres"
        $env:HLL_DB_HOST_PORT = "5432"
    }

    $redisHost = if ($env:HLL_REDIS_HOST) { $env:HLL_REDIS_HOST.Trim() } else { "" }
    if ($redisHost -eq "" -or $redisHost -in @("localhost", "127.0.0.1", "::1")) {
        $env:HLL_REDIS_HOST = "redis"
        $env:HLL_REDIS_HOST_PORT = "6379"
    }
}

function New-DockerComposeEnvFile {
    if ($env:DEPLOY_MODE -ne "docker") {
        return $ConfigFile
    }

    $envLines = New-Object System.Collections.Generic.List[string]
    $seenKeys = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)

    foreach ($line in (Get-Content $ConfigFile -Encoding UTF8)) {
        $trimmed = $line.Trim()
        if ($trimmed -eq "" -or $trimmed.StartsWith("#")) {
            continue
        }

        $eqIdx = $line.IndexOf("=")
        if ($eqIdx -le 0) {
            continue
        }

        $key = $line.Substring(0, $eqIdx).Trim()
        if (-not $key) {
            continue
        }

        $seenKeys.Add($key) | Out-Null
        $value = [Environment]::GetEnvironmentVariable($key, "Process")
        if ($null -eq $value) {
            $value = ""
        }
        $envLines.Add("${key}=${value}")
    }

    $derivedKeys = @("HLL_DB_URL", "HLL_REDIS_URL", "HLL_REDIS_PORT")
    foreach ($key in $derivedKeys) {
        if ($seenKeys.Contains($key)) {
            continue
        }

        $value = [Environment]::GetEnvironmentVariable($key, "Process")
        if ($null -eq $value) {
            continue
        }
        $envLines.Add("${key}=${value}")
    }

    $tempEnvFile = Join-Path ([System.IO.Path]::GetTempPath()) ("hll-crcon-docker-{0}.env" -f [System.Guid]::NewGuid().ToString("N"))
    Set-Content -Path $tempEnvFile -Value $envLines -Encoding UTF8
    return $tempEnvFile
}

# ============================================================================
# Load configuration / 加载配置
# ============================================================================
function Load-Config {
    if (-not (Test-Path $ConfigFile)) {
        $templateFile = Join-Path $ScriptDir "config.env"
        if (Test-Path $templateFile) {
            Log-Warn ".env not found, copying from config.env template"
            Log-Warn ".env 文件未找到，从 config.env 模板复制"
            Copy-Item $templateFile $ConfigFile
        } else {
            Log-Error "No configuration file found! Create .env from config.env first."
            Log-Error "未找到配置文件！请先从 config.env 创建 .env"
            exit 1
        }
    }

    Reset-ManagedEnv

    # Parse .env file
    $envContent = Get-Content $ConfigFile -Encoding UTF8
    foreach ($line in $envContent) {
        $line = $line.Trim()
        if ($line -eq "" -or $line.StartsWith("#")) { continue }
        $eqIdx = $line.IndexOf("=")
        if ($eqIdx -le 0) { continue }
        $key = $line.Substring(0, $eqIdx).Trim()
        $value = $line.Substring($eqIdx + 1).Trim()
        # Always set from .env file (ensures clean state on re-runs in same shell)
        # .env 文件始终为准（确保同一 shell 中重启时状态正确）
        [Environment]::SetEnvironmentVariable($key, $value, "Process")
    }

    Apply-DockerServiceDefaults

    # Derived values
    $dbUser = $env:HLL_DB_USER
    $dbPass = $env:HLL_DB_PASSWORD
    $dbHost = $env:HLL_DB_HOST
    $dbPort = $env:HLL_DB_HOST_PORT
    $dbName = $env:HLL_DB_NAME
    $env:HLL_DB_URL = "postgresql://${dbUser}:${dbPass}@${dbHost}:${dbPort}/${dbName}"

    $redisHost = $env:HLL_REDIS_HOST
    $redisPort = $env:HLL_REDIS_HOST_PORT
    $redisDb   = $env:HLL_REDIS_DB
    $env:HLL_REDIS_URL = "redis://${redisHost}:${redisPort}/${redisDb}"

    # Code expects HLL_REDIS_PORT (docker-compose maps HLL_REDIS_HOST_PORT -> HLL_REDIS_PORT)
    # 代码使用 HLL_REDIS_PORT，Docker 中由 HLL_REDIS_HOST_PORT 映射，原生模式需手动设置
    $env:HLL_REDIS_PORT = $redisPort

    $env:PYTHONPATH = $ScriptDir
    $env:DJANGO_SETTINGS_MODULE = "rconweb.settings"

    # Resolve LOGGING_PATH to absolute path (relative paths break when WorkingDirectory changes)
    # 将日志路径转为绝对路径（相对路径在子进程中会出错）
    if ($env:LOGGING_PATH) {
        if (-not [System.IO.Path]::IsPathRooted($env:LOGGING_PATH)) {
            $script:LogsDir = Join-Path $ScriptDir $env:LOGGING_PATH
        } else {
            $script:LogsDir = $env:LOGGING_PATH
        }
    } else {
        $script:LogsDir = Join-Path $ScriptDir "logs"
    }
    $env:LOGGING_PATH = $script:LogsDir
    New-Item -ItemType Directory -Force -Path $script:LogsDir | Out-Null
    New-Item -ItemType Directory -Force -Path $PidDir | Out-Null
}

# ============================================================================
# Check commands / 检查命令
# ============================================================================
function Test-Command {
    param([string]$Name)
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Get-PythonCmd {
    if ($env:PYTHON_EXE) {
        if (Test-Path $env:PYTHON_EXE) { return $env:PYTHON_EXE }
        if (Test-Command $env:PYTHON_EXE) { return $env:PYTHON_EXE }
    }
    if (Test-Command "python") { return "python" }
    if (Test-Command "python3") { return "python3" }
    return $null
}

function Get-PipCmd {
    if ($env:PIP_EXE) {
        if (Test-Path $env:PIP_EXE) { return $env:PIP_EXE }
        if (Test-Command $env:PIP_EXE) { return $env:PIP_EXE }
    }
    if (Test-Command "pip") { return "pip" }
    if (Test-Command "pip3") { return "pip3" }
    return $null
}

# ============================================================================
# Check native dependencies / 检查原生模式依赖
# ============================================================================
function Check-NativeDeps {
    Log-Step "Checking dependencies / 检查依赖..."
    $missing = $false

    $pythonCmd = Get-PythonCmd
    if (-not $pythonCmd) {
        Log-Error "Python 3.11+ required / 需要 Python 3.11+"
        $missing = $true
    } else {
        $pyVer = & $pythonCmd --version 2>&1
        Log-Info "Python: $pyVer"
        $pyVersionText = & $pythonCmd -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')"
        $pyVersionParts = $pyVersionText.Trim().Split(".")
        if (
            [int]$pyVersionParts[0] -lt 3 -or
            ([int]$pyVersionParts[0] -eq 3 -and [int]$pyVersionParts[1] -lt 11)
        ) {
            Log-Error "Python 3.11+ required, found $pyVersionText / 需要 Python 3.11+，当前为 $pyVersionText"
            $missing = $true
        }
    }

    if (-not (Get-PipCmd)) {
        Log-Error "pip required / 需要 pip"
        $missing = $true
    }

    if (-not (Test-Command "git")) {
        Log-Error "git is required (some dependencies use git+https://) / 需要 git（部分依赖使用 git+https://）"
        $missing = $true
    } else {
        Log-Info "Git: $(& git --version 2>&1)"
    }

    if (Test-Command "node") {
        $nodeVer = & node --version 2>&1
        Log-Info "Node.js: $nodeVer"
    } else {
        Log-Warn "Node.js not found, frontend will not be available / Node.js 未找到，前端不可用"
    }

    if (-not (Test-Command "npm")) {
        Log-Warn "npm not found, frontend will not be available / npm 未找到，前端不可用"
    }

    if ($missing) {
        Log-Error "Missing required dependencies. Please install them first."
        Log-Error "缺少必要依赖，请先安装。"
        exit 1
    }
}

function Invoke-BackupRestore {
    param(
        [ValidateSet("backup", "restore")]
        [string]$Action,
        [string]$ArchivePath = ""
    )

    $pythonCmd = Get-PythonCmd
    if (-not $pythonCmd) {
        Log-Error "Python is required for backup and restore / 备份恢复需要 Python"
        exit 1
    }

    $toolPath = Join-Path $ScriptDir "tools\backup_restore.py"
    if (-not (Test-Path $toolPath)) {
        Log-Error "Backup helper not found: $toolPath"
        exit 1
    }

    $args = @($toolPath, $Action, "--env-file", $ConfigFile)
    if ($env:DEPLOY_MODE -eq "docker") {
        $composeFile = Get-DockerComposeFile
        $args += @("--docker-compose-file", $composeFile)
    }

    if ($Action -eq "backup" -and $ArchivePath) {
        $args += @("--output", $ArchivePath)
    }
    if ($Action -eq "restore") {
        if (-not $ArchivePath) {
            Log-Error "RestorePath is required / 恢复时必须提供 RestorePath"
            exit 1
        }
        $args += @("--input", $ArchivePath)
    }

    Log-Step "$(($Action.Substring(0,1).ToUpper() + $Action.Substring(1))) CRCON data / 处理 CRCON 备份恢复..."
    & $pythonCmd @args
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
}

# ============================================================================
# Check Docker dependencies / 检查 Docker 依赖
# ============================================================================
function Check-DockerDeps {
    Log-Step "Checking Docker dependencies / 检查 Docker 依赖..."
    if (-not (Test-Command "docker")) {
        Log-Error "Docker is not installed / Docker 未安装"
        exit 1
    }
    $dockerVer = & docker --version 2>&1
    Log-Info "Docker: $dockerVer"

    # Verify the daemon is actually reachable (not just the CLI)
    # 验证 Docker daemon 是否真正可用，而不仅仅是 CLI
    & docker info 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Log-Error "Docker daemon is not running. Please start Docker Desktop first."
        Log-Error "Docker daemon 未运行，请先启动 Docker Desktop。"
        exit 1
    }
}

# ============================================================================
# Connectivity checks / 连接检查
# ============================================================================
function Check-Redis {
    Log-Info "Checking Redis at $($env:HLL_REDIS_HOST):$($env:HLL_REDIS_HOST_PORT)..."
    $pythonCmd = Get-PythonCmd
    if (-not $pythonCmd) { Log-Warn "Cannot check Redis without Python"; return $true }

    $checkScript = @"
import redis, sys
try:
    r = redis.Redis(host='$($env:HLL_REDIS_HOST)', port=$($env:HLL_REDIS_HOST_PORT), db=$($env:HLL_REDIS_DB))
    r.ping()
    print('Redis: OK')
except Exception as e:
    print(f'Redis connection failed: {e}', file=sys.stderr)
    sys.exit(1)
"@
    $result = & $pythonCmd -c $checkScript 2>&1
    if ($LASTEXITCODE -eq 0) {
        Log-Info "Redis: OK"
        return $true
    }

    Log-Error "Cannot connect to Redis at $($env:HLL_REDIS_HOST):$($env:HLL_REDIS_HOST_PORT)"
    Log-Error "无法连接到 Redis $($env:HLL_REDIS_HOST):$($env:HLL_REDIS_HOST_PORT)"
    Log-Error "Please ensure Redis is running. / 请确保 Redis 正在运行。"
    return $false
}

function Check-Postgres {
    Log-Info "Checking PostgreSQL at $($env:HLL_DB_HOST):$($env:HLL_DB_HOST_PORT)..."
    $pythonCmd = Get-PythonCmd
    if (-not $pythonCmd) { Log-Warn "Cannot check PostgreSQL without Python"; return $true }

    $checkScript = @"
import sys
try:
    import psycopg2
    conn = psycopg2.connect(host='$($env:HLL_DB_HOST)', port=$($env:HLL_DB_HOST_PORT),
                            user='$($env:HLL_DB_USER)', password='$($env:HLL_DB_PASSWORD)',
                            dbname='$($env:HLL_DB_NAME)')
    conn.close()
    print('PostgreSQL: OK')
except Exception as e:
    print(f'PostgreSQL connection failed: {e}', file=sys.stderr)
    sys.exit(1)
"@
    $result = & $pythonCmd -c $checkScript 2>&1
    if ($LASTEXITCODE -eq 0) {
        Log-Info "PostgreSQL: OK"
        return $true
    }

    Log-Error "Cannot connect to PostgreSQL at $($env:HLL_DB_HOST):$($env:HLL_DB_HOST_PORT)"
    Log-Error "无法连接到 PostgreSQL $($env:HLL_DB_HOST):$($env:HLL_DB_HOST_PORT)"
    Log-Error "Please ensure PostgreSQL is running and the database '$($env:HLL_DB_NAME)' exists."
    Log-Error "请确保 PostgreSQL 正在运行且数据库 '$($env:HLL_DB_NAME)' 已创建。"
    return $false
}

# ============================================================================
# Install Python dependencies / 安装 Python 依赖
# ============================================================================
function Install-PythonDeps {
    Log-Step "Installing Python dependencies / 安装 Python 依赖..."
    $pythonCmd = Get-PythonCmd

    $venvDir = Join-Path $ScriptDir "venv"
    if (-not (Test-Path $venvDir)) {
        Log-Info "Creating virtual environment / 创建虚拟环境..."
        & $pythonCmd -m venv $venvDir
    }

    # Activate virtual environment
    $activateScript = Join-Path $venvDir "Scripts\Activate.ps1"
    if (Test-Path $activateScript) {
        & $activateScript
    } else {
        Log-Warn "Virtual environment activation script not found / 虚拟环境激活脚本未找到"
    }

    # Use Chinese PyPI mirror for faster downloads in China / 使用国内镜像加速
    $PIP_MIRROR = "https://mirrors.aliyun.com/pypi/simple"
    $PIP_TRUSTED = "pypi.tuna.tsinghua.edu.cn"

    $reqFile = Join-Path $ScriptDir "requirements.txt"
    $actualReqFile = $reqFile

    # If GITHUB_PROXY is set, rewrite git+https://github.com URLs
    # 如果设置了 GITHUB_PROXY，替换 git+https://github.com 地址
    if ($env:GITHUB_PROXY) {
        Log-Info "Using GitHub proxy: $($env:GITHUB_PROXY) / 使用 GitHub 代理"
        $tmpReq = Join-Path $ScriptDir "requirements_proxy.txt"
        (Get-Content $reqFile -Encoding UTF8) -replace 'git\+https://github\.com/', "git+$($env:GITHUB_PROXY)/https://github.com/" | Set-Content $tmpReq -Encoding UTF8
        $actualReqFile = $tmpReq
    }

    & pip install -r $actualReqFile -i $PIP_MIRROR --trusted-host $PIP_TRUSTED 2>&1 | Select-Object -Last 10
    if ($LASTEXITCODE -ne 0) {
        Log-Warn "Retrying without mirror/proxy... / 尝试不使用镜像和代理重试..."
        & pip install -r $reqFile 2>&1 | Select-Object -Last 10
    }
    & pip install daphne waitress -i $PIP_MIRROR --trusted-host $PIP_TRUSTED 2>&1 | Select-Object -Last 3

    # Clean up temp file
    if (Test-Path (Join-Path $ScriptDir "requirements_proxy.txt")) {
        Remove-Item (Join-Path $ScriptDir "requirements_proxy.txt") -Force
    }
    Log-Info "Python dependencies installed / Python 依赖安装完成"
}

# ============================================================================
# Install frontend dependencies / 安装前端依赖
# ============================================================================
function Install-FrontendDeps {
    if ($env:FRONTEND_MODE -eq "skip") { return }
    if (-not (Test-Command "npm")) {
        Log-Warn "npm not found, skipping frontend / npm 未找到，跳过前端"
        $env:FRONTEND_MODE = "skip"
        return
    }
    Log-Step "Installing frontend dependencies / 安装前端依赖..."
    $guiDir = Join-Path $ScriptDir "rcongui"

    # Configure npm mirror for China / 配置国内 npm 镜像
    & npm config set registry https://registry.npmmirror.com 2>$null
    & npm config set strict-ssl false 2>$null

    Push-Location $guiDir
    & npm install 2>&1 | Select-Object -Last 5
    if ($LASTEXITCODE -ne 0) {
        Log-Error "npm install failed / npm install 失败"
        Pop-Location
        $env:FRONTEND_MODE = "skip"
        return
    }
    Pop-Location
    Log-Info "Frontend dependencies installed / 前端依赖安装完成"
}

# ============================================================================
# Database migrations / 数据库迁移
# ============================================================================
function Run-Migrations {
    Log-Step "Running database migrations / 运行数据库迁移..."
    $pythonCmd = Get-PythonCmd

    # Alembic migrations (SQLAlchemy models)
    Push-Location $ScriptDir
    & $pythonCmd -m alembic upgrade head 2>&1 | Select-Object -Last 5
    Pop-Location

    # Django migrations
    $djangoManage = Join-Path $ScriptDir "rconweb\manage.py"
    & $pythonCmd $djangoManage makemigrations --no-input 2>&1 | Select-Object -Last 3
    & $pythonCmd $djangoManage migrate --noinput 2>&1 | Select-Object -Last 3

    Log-Info "Database migrations completed / 数据库迁移完成"
}

# ============================================================================
# Seed initial data / 初始化数据
# ============================================================================
function Seed-Data {
    Log-Step "Seeding initial data / 初始化数据..."
    $pythonCmd = Get-PythonCmd

    & $pythonCmd -m rcon.user_config.seed_db 2>&1 | Select-Object -Last 3

    if (-not $env:DONT_SEED_ADMIN_USER) {
        $seedAdminUser = Get-SeedAdminUsername
        Log-Info "Creating seeded admin user ($seedAdminUser) / 创建预置管理员用户 ($seedAdminUser)"
        $djangoManage = Join-Path $ScriptDir "rconweb\manage.py"
        $seedScript = @'
import os
from django.contrib.auth.models import User

username = os.environ.get("DEFAULT_ADMIN_USERNAME") or "admin"
password = os.environ.get("DEFAULT_ADMIN_PASSWORD") or "admin"

if not User.objects.filter(username=username).exists():
    User.objects.create_superuser(username, "admin@example.com", password)
    print(f"Seeded admin user: {username}")
else:
    print(f"Admin user already exists: {username}")
'@
        $seedScript | & $pythonCmd $djangoManage shell 2>&1 | Select-Object -Last 3
    }
}

# ============================================================================
# Build frontend / 构建前端
# ============================================================================
function Build-Frontend {
    if ($env:FRONTEND_MODE -ne "build") { return }
    Log-Step "Building frontend / 构建前端..."

    # Vite uses loadEnv() which reads from .env files, not process.env
    $guiDir = Join-Path $ScriptDir "rcongui"
    $envFile = Join-Path $guiDir ".env.production"
    "REACT_APP_API_URL=/api/" | Set-Content $envFile -Encoding UTF8

    Push-Location $guiDir
    & npm run build 2>&1 | Select-Object -Last 10
    Pop-Location

    # Copy to Django frontend dir
    $frontendDir = Join-Path $ScriptDir "static\frontend"
    New-Item -ItemType Directory -Force -Path $frontendDir | Out-Null

    $distDir = Join-Path $ScriptDir "rcongui\dist"
    if (Test-Path $distDir) {
        Get-ChildItem -Path $frontendDir -Force | Remove-Item -Recurse -Force
        Copy-Item -Path "$distDir\*" -Destination $frontendDir -Recurse -Force
        Log-Info "Frontend built and copied / 前端构建并复制完成"
    } else {
        Log-Warn "Frontend build output not found / 前端构建产物未找到"
    }

    # Collect Django static files
    $pythonCmd = Get-PythonCmd
    $djangoManage = Join-Path $ScriptDir "rconweb\manage.py"
    & $pythonCmd $djangoManage collectstatic --noinput 2>&1 | Select-Object -Last 3
}

# ============================================================================
# Detect configured servers / 检测已配置的服务器
# ============================================================================
function Get-ServerList {
    # Returns array of server config hashtables.
    # Server 1 uses base env vars; additional servers use _N suffix.
    # 返回服务器配置哈希表数组。服务器 1 使用基础环境变量，其他服务器使用 _N 后缀。
    $servers = @()

    # Server 1 (always present)
    $servers += @{
        ServerNumber  = if ($env:SERVER_NUMBER) { $env:SERVER_NUMBER } else { "1" }
        HllHost       = $env:HLL_HOST
        HllPort       = $env:HLL_PORT
        HllPassword   = $env:HLL_PASSWORD
        RedisDb       = if ($env:HLL_REDIS_DB) { $env:HLL_REDIS_DB } else { "1" }
        RconwebPort   = if ($env:RCONWEB_PORT) { $env:RCONWEB_PORT } else { "8010" }
        DaphnePort    = "8001"
    }

    # Scan for additional servers (_2, _3, ... _10)
    # 扫描额外服务器配置
    for ($i = 2; $i -le 10; $i++) {
        $srvHost = [Environment]::GetEnvironmentVariable("HLL_HOST_$i", "Process")
        if (-not $srvHost) { continue }
        $port = [Environment]::GetEnvironmentVariable("HLL_PORT_$i", "Process")
        $pass = [Environment]::GetEnvironmentVariable("HLL_PASSWORD_$i", "Process")
        if (-not $port -or -not $pass) {
            Log-Warn "Server $i has HLL_HOST_$i but missing HLL_PORT_$i or HLL_PASSWORD_$i, skipping"
            continue
        }
        $srvNum   = [Environment]::GetEnvironmentVariable("SERVER_NUMBER_$i", "Process")
        $redisDb  = [Environment]::GetEnvironmentVariable("HLL_REDIS_DB_$i", "Process")
        $webPort  = [Environment]::GetEnvironmentVariable("RCONWEB_PORT_$i", "Process")
        $servers += @{
            ServerNumber  = if ($srvNum)  { $srvNum }  else { "$i" }
            HllHost       = $srvHost
            HllPort       = $port
            HllPassword   = $pass
            RedisDb       = if ($redisDb) { $redisDb } else { "$i" }
            RconwebPort   = if ($webPort) { $webPort } else { "$([int]8009 + $i)" }
            DaphnePort    = "$([int]8000 + $i)"
        }
    }

    return $servers
}

function Get-DockerComposeFile {
    $servers = @(Get-ServerList)
    if ($servers.Count -gt 1) {
        $multiCompose = Join-Path $ScriptDir "docker-templates\ten-servers.yaml"
        if (Test-Path $multiCompose) {
            return $multiCompose
        }
    }

    $preferred = Join-Path $ScriptDir "docker-templates\one-server-unified.yaml"
    if (Test-Path $preferred) {
        return $preferred
    }

    return (Join-Path $ScriptDir "docker-templates\one-server.yaml")
}

function Get-ServerDomain {
    param([hashtable]$Server)

    $srvNum = [string]$Server.ServerNumber
    $explicitVar = if ($srvNum -eq "1") { "SERVER_DOMAIN" } else { "SERVER_DOMAIN_$srvNum" }
    $explicit = [Environment]::GetEnvironmentVariable($explicitVar, "Process")
    if ($explicit) {
        return $explicit.Trim()
    }

    $baseDomain = if ($env:PROXY_BASE_DOMAIN) { $env:PROXY_BASE_DOMAIN.Trim() } else { "" }
    if (-not $baseDomain) {
        return ""
    }

    if ($srvNum -eq "1") {
        return "rcon.$baseDomain"
    }
    return "rcon$srvNum.$baseDomain"
}

function Generate-ProxyConfig {
    $servers = @(Get-ServerList)
    $outputDir = if ($env:PROXY_OUTPUT_DIR) { $env:PROXY_OUTPUT_DIR } else { ".\generated_proxy" }
    if (-not [System.IO.Path]::IsPathRooted($outputDir)) {
        $outputDir = Join-Path $ScriptDir $outputDir
    }
    New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

    $outputFile = Join-Path $outputDir "crcon.nginx.conf"
    $lines = @(
        'map $http_upgrade $connection_upgrade {',
        '    default upgrade;',
        "    '' close;",
        '}',
        ''
    )

    $written = 0
    foreach ($srv in $servers) {
        $domain = Get-ServerDomain -Server $srv
        if (-not $domain) {
            Log-Warn "No domain configured for server $($srv.ServerNumber), skipping proxy block"
            continue
        }

        $lines += @(
            "# Server $($srv.ServerNumber) -> http://127.0.0.1:$($srv.RconwebPort)",
            'server {',
            '    listen 80;',
            "    server_name $domain;",
            '',
            '    location / {',
            "        proxy_pass http://127.0.0.1:$($srv.RconwebPort);",
            '        proxy_http_version 1.1;',
            '        proxy_set_header Host $host;',
            '        proxy_set_header X-Real-IP $remote_addr;',
            '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
            '        proxy_set_header X-Forwarded-Proto $scheme;',
            '        proxy_set_header Upgrade $http_upgrade;',
            '        proxy_set_header Connection $connection_upgrade;',
            '    }',
            '}',
            ''
        )
        $written += 1
    }

    if ($written -eq 0) {
        Log-Warn "No proxy entries generated. Configure PROXY_BASE_DOMAIN or SERVER_DOMAIN first."
        return
    }

    Set-Content -Path $outputFile -Value $lines -Encoding UTF8
    Log-Info "Generated nginx proxy config: $outputFile"
}

function Show-Status {
    Log-Step "Service status / 服务状态"
    $servers = @(Get-ServerList)
    foreach ($srv in $servers) {
        $domain = Get-ServerDomain -Server $srv
        if ($domain) {
            Log-Info "Configured server $($srv.ServerNumber): http://localhost:$($srv.RconwebPort) -> $domain"
        } else {
            Log-Info "Configured server $($srv.ServerNumber): http://localhost:$($srv.RconwebPort)"
        }
    }

    $pidFiles = @()
    if (Test-Path $PidDir) {
        $pidFiles = Get-ChildItem -Path $PidDir -Filter "*.pid"
    }
    if (-not $pidFiles -or $pidFiles.Count -eq 0) {
        Log-Warn "No PID files found. Native services may not be running."
    } else {
        foreach ($pidFile in $pidFiles) {
            $pidVal = (Get-Content $pidFile.FullName -ErrorAction SilentlyContinue).Trim()
            $state = "stopped"
            if ($pidVal) {
                $proc = Get-Process -Id ([int]$pidVal) -ErrorAction SilentlyContinue
                if ($proc) {
                    $state = "running"
                }
            }
            Log-Info "$($pidFile.BaseName): $state"
        }
    }

    if ($env:DEPLOY_MODE -eq "docker" -and (Test-Command "docker")) {
        $composeFile = Get-DockerComposeFile
        $composeEnvFile = New-DockerComposeEnvFile
        try {
            Log-Info "Docker compose file: $composeFile"
            & docker compose --env-file $composeEnvFile -f $composeFile ps
        } finally {
            if ($composeEnvFile -ne $ConfigFile -and (Test-Path $composeEnvFile)) {
                Remove-Item $composeEnvFile -Force -ErrorAction SilentlyContinue
            }
        }
    }
}

# ============================================================================
# Set server environment / 设置服务器环境变量
# ============================================================================
function Set-ServerEnv {
    param([hashtable]$Server)
    $env:SERVER_NUMBER = $Server.ServerNumber
    $env:HLL_HOST      = $Server.HllHost
    $env:HLL_PORT      = $Server.HllPort
    $env:HLL_PASSWORD  = $Server.HllPassword
    $env:HLL_REDIS_DB  = $Server.RedisDb
    $env:RCONWEB_PORT  = $Server.RconwebPort
    # Rebuild Redis URL with this server's DB
    $env:HLL_REDIS_URL = "redis://$($env:HLL_REDIS_HOST):$($env:HLL_REDIS_HOST_PORT)/$($Server.RedisDb)"
}

# ============================================================================
# Start a single server instance (backend + workers)
# 启动单个服务器实例（后端 + 工作进程）
# ============================================================================
function Start-ServerInstance {
    param([hashtable]$Server)

    $srvNum = $Server.ServerNumber
    $pidPrefix = "s${srvNum}"
    Log-Step "Starting Server ${srvNum} ($($Server.HllHost):$($Server.HllPort)) on port $($Server.RconwebPort)..."
    Log-Step "启动服务器 ${srvNum} ($($Server.HllHost):$($Server.HllPort)) 端口 $($Server.RconwebPort)..."

    # Set environment for this server instance
    Set-ServerEnv -Server $Server

    $pythonCmd = Get-PythonCmd
    $rootManage = Join-Path $ScriptDir "manage.py"
    $djangoManage = Join-Path $ScriptDir "rconweb\manage.py"
    $rconwebPort = $Server.RconwebPort
    $daphnePort = $Server.DaphnePort
    $nbWorkers = if ($env:NB_API_WORKERS) { $env:NB_API_WORKERS } else { "1" }
    $nbThreads = if ($env:NB_API_THREADS) { $env:NB_API_THREADS } else { "8" }

    # --- Register API key (for server discovery) ---
    $env:LOGGING_FILENAME = "api_${srvNum}.log"
    & $pythonCmd $rootManage register_api 2>&1 | Select-Object -Last 3

    # --- Start web server (Waitress or Django runserver) ---
    if (Test-Command "waitress-serve") {
        Log-Info "  Waitress on port ${rconwebPort}..."
        $waitressLog = Join-Path $script:LogsDir "waitress_${srvNum}.log"
        $waitressArgs = @(
            "--host=0.0.0.0",
            "--port=$rconwebPort",
            "--threads=$([int]$nbWorkers * [int]$nbThreads)",
            "rconweb.wsgi:application"
        )
        $proc = Start-Process -FilePath "waitress-serve" `
            -ArgumentList $waitressArgs `
            -WorkingDirectory (Join-Path $ScriptDir "rconweb") `
            -RedirectStandardOutput $waitressLog `
            -RedirectStandardError (Join-Path $script:LogsDir "waitress_err_${srvNum}.log") `
            -PassThru -NoNewWindow
        $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_waitress.pid") -Encoding ASCII
        Log-Info "  [OK] Waitress (PID $($proc.Id))"
    } else {
        Log-Info "  Django runserver on port ${rconwebPort}..."
        $runserverLog = Join-Path $script:LogsDir "runserver_${srvNum}.log"
        $proc = Start-Process -FilePath $pythonCmd `
            -ArgumentList @($djangoManage, "runserver", "0.0.0.0:$rconwebPort") `
            -WorkingDirectory (Join-Path $ScriptDir "rconweb") `
            -RedirectStandardOutput $runserverLog `
            -RedirectStandardError (Join-Path $script:LogsDir "runserver_err_${srvNum}.log") `
            -PassThru -NoNewWindow
        $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_runserver.pid") -Encoding ASCII
        Log-Info "  [OK] Django runserver (PID $($proc.Id))"
    }

    # --- Daphne WebSocket server ---
    if (Test-Command "daphne") {
        Log-Info "  Daphne (WebSocket) on port ${daphnePort}..."
        $daphneLog = Join-Path $script:LogsDir "daphne_${srvNum}.log"
        $daphneProc = Start-Process -FilePath "daphne" `
            -ArgumentList @("-b", "0.0.0.0", "-p", $daphnePort, "rconweb.asgi:application") `
            -WorkingDirectory (Join-Path $ScriptDir "rconweb") `
            -RedirectStandardOutput $daphneLog `
            -RedirectStandardError (Join-Path $script:LogsDir "daphne_err_${srvNum}.log") `
            -PassThru -NoNewWindow
        $daphneProc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_daphne.pid") -Encoding ASCII
        Log-Info "  [OK] Daphne (PID $($daphneProc.Id))"
    }

    # --- Background workers ---
    # 辅助函数：启动单个 manage.py 工作进程
    function Start-Worker {
        param(
            [string]$Name,
            [string]$Command,
            [string[]]$Arguments = @(),
            [string]$LogFilename,
            [hashtable]$ExtraEnv = @{}
        )
        $workerLogFile = Join-Path $script:LogsDir $LogFilename
        $workerErrFile = Join-Path $script:LogsDir ($LogFilename -replace '\.log$', '_err.log')
        $env:LOGGING_FILENAME = $LogFilename
        foreach ($k in $ExtraEnv.Keys) {
            [Environment]::SetEnvironmentVariable($k, $ExtraEnv[$k], "Process")
        }
        $allArgs = @($rootManage, $Command) + $Arguments
        try {
            $proc = Start-Process -FilePath $pythonCmd `
                -ArgumentList $allArgs `
                -WorkingDirectory $ScriptDir `
                -RedirectStandardOutput $workerLogFile `
                -RedirectStandardError $workerErrFile `
                -PassThru -NoNewWindow
            $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_worker_${Name}.pid") -Encoding ASCII
            Log-Info "  [OK] ${Name} (PID $($proc.Id))"
        } catch {
            Log-Warn "  [FAIL] ${Name} - $($_.Exception.Message)"
        }
    }

    # Core workers
    Start-Worker -Name "log_event_loop" -Command "log_loop" `
        -LogFilename "log_event_loop_${srvNum}.log"
    Start-Worker -Name "log_stream" -Command "log_stream" `
        -LogFilename "log_stream_${srvNum}.log"
    Start-Worker -Name "log_recorder" -Command "log_recorder" `
        -Arguments @("-i", "10") `
        -LogFilename "log_recorder_${srvNum}.log"
    Start-Worker -Name "live_stats" -Command "live_stats_loop" `
        -LogFilename "live_stats_loop_${srvNum}.log"

    # Automation workers
    Start-Worker -Name "broadcasts" -Command "broadcast_loop" `
        -LogFilename "broadcasts_${srvNum}.log"
    Start-Worker -Name "auto_settings" -Command "auto_settings" `
        -LogFilename "auto_settings_${srvNum}.log"
    Start-Worker -Name "routines" -Command "routines" `
        -LogFilename "routines_${srvNum}.log"
    Start-Worker -Name "automod" -Command "automod" `
        -LogFilename "automod_${srvNum}.log" `
        -ExtraEnv @{ COMMANDS_LOGLEVEL = "CRITICAL"; LOGGING_LEVEL = "INFO" }
    Start-Worker -Name "blacklists" -Command "blacklists" `
        -LogFilename "blacklists_${srvNum}.log"

    # VIP / Player management workers
    Start-Worker -Name "expiring_vips" -Command "expiring_vips" `
        -LogFilename "expiring_vips_${srvNum}.log"
    Start-Worker -Name "seed_vip" -Command "seed_vip" `
        -LogFilename "seed_vip_${srvNum}.log"
    Start-Worker -Name "watch_killrate" -Command "watch_killrate" `
        -LogFilename "watch_killrate_${srvNum}.log"

    # Scoreboard
    $scoreboardLog = Join-Path $script:LogsDir "scoreboard_${srvNum}.log"
    $scoreboardErr = Join-Path $script:LogsDir "scoreboard_${srvNum}_err.log"
    $env:LOGGING_FILENAME = "scoreboard_${srvNum}.log"
    try {
        $proc = Start-Process -FilePath $pythonCmd `
            -ArgumentList @("-m", "rcon.scoreboard") `
            -WorkingDirectory $ScriptDir `
            -RedirectStandardOutput $scoreboardLog `
            -RedirectStandardError $scoreboardErr `
            -PassThru -NoNewWindow
        $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_worker_scoreboard.pid") -Encoding ASCII
        Log-Info "  [OK] scoreboard (PID $($proc.Id))"
    } catch {
        Log-Warn "  [FAIL] scoreboard - $($_.Exception.Message)"
    }

    # RQ Worker
    $rqLog = Join-Path $script:LogsDir "rq_worker_${srvNum}.log"
    $rqErr = Join-Path $script:LogsDir "rq_worker_${srvNum}_err.log"
    $env:LOGGING_FILENAME = "workers_${srvNum}.log"
    if (Test-Command "rq") {
        try {
            $proc = Start-Process -FilePath "rq" `
                -ArgumentList @("worker", "--with-scheduler", "-u", $env:HLL_REDIS_URL) `
                -WorkingDirectory $ScriptDir `
                -RedirectStandardOutput $rqLog `
                -RedirectStandardError $rqErr `
                -PassThru -NoNewWindow
            $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_worker_rq.pid") -Encoding ASCII
            Log-Info "  [OK] rq worker (PID $($proc.Id))"
        } catch {
            Log-Warn "  [FAIL] rq worker - $($_.Exception.Message)"
        }
    } else {
        try {
            $proc = Start-Process -FilePath $pythonCmd `
                -ArgumentList @("-m", "rq.cli", "worker", "--with-scheduler", "-u", $env:HLL_REDIS_URL) `
                -WorkingDirectory $ScriptDir `
                -RedirectStandardOutput $rqLog `
                -RedirectStandardError $rqErr `
                -PassThru -NoNewWindow
            $proc.Id | Out-File (Join-Path $PidDir "${pidPrefix}_worker_rq.pid") -Encoding ASCII
            Log-Info "  [OK] rq worker (PID $($proc.Id))"
        } catch {
            Log-Warn "  [FAIL] rq worker - $($_.Exception.Message)"
        }
    }

    Log-Info "Server ${srvNum} fully started / 服务器 ${srvNum} 全部启动完成"
}

# ============================================================================
# Start frontend dev server / 启动前端开发服务器
# ============================================================================
function Start-FrontendDev {
    if ($env:FRONTEND_MODE -ne "dev") { return }
    if (-not (Test-Command "npm")) { return }

    Log-Step "Starting frontend dev server / 启动前端开发服务器..."
    $rconwebPort = if ($env:RCONWEB_PORT) { $env:RCONWEB_PORT } else { "8010" }
    $devPort = if ($env:FRONTEND_DEV_PORT) { $env:FRONTEND_DEV_PORT } else { "3000" }
    $env:VITE_CRCON_SERVER_URL = "http://localhost:$rconwebPort"

    $frontendLog = Join-Path $script:LogsDir "frontend_dev.log"
    $proc = Start-Process -FilePath "npm" `
        -ArgumentList @("run", "dev", "--", "--port", $devPort) `
        -WorkingDirectory (Join-Path $ScriptDir "rcongui") `
        -RedirectStandardOutput $frontendLog `
        -RedirectStandardError (Join-Path $script:LogsDir "frontend_dev_err.log") `
        -PassThru -NoNewWindow
    $proc.Id | Out-File (Join-Path $PidDir "frontend.pid") -Encoding ASCII
    Log-Info "Frontend dev server at http://localhost:$devPort"
}

# ============================================================================
# Docker mode startup / Docker 模式启动
# ============================================================================
function Start-Docker {
    Check-DockerDeps
    $composeFile = Get-DockerComposeFile
    $composeEnvFile = New-DockerComposeEnvFile

    Log-Step "Starting with Docker Compose / 使用 Docker Compose 启动..."
    Log-Info "Compose file: $composeFile"

    try {
        & docker compose --env-file $composeEnvFile -f $composeFile up -d --build
        if ($LASTEXITCODE -ne 0) {
            throw "Docker Compose startup failed (exit code $LASTEXITCODE)"
        }
    } finally {
        if ($composeEnvFile -ne $ConfigFile -and (Test-Path $composeEnvFile)) {
            Remove-Item $composeEnvFile -Force -ErrorAction SilentlyContinue
        }
    }

    Log-Info "Docker services started / Docker 服务已启动"
    $port = if ($env:RCONWEB_PORT) { $env:RCONWEB_PORT } else { "8010" }
    Log-Info "Panel URL: http://localhost:$port"
}

# ============================================================================
# Native mode startup / 原生模式启动
# ============================================================================
function Start-Native {
    Check-NativeDeps
    Install-PythonDeps

    # Activate venv
    $activateScript = Join-Path $ScriptDir "venv\Scripts\Activate.ps1"
    if (Test-Path $activateScript) { & $activateScript }

    if (-not (Check-Redis))   { exit 1 }
    if (-not (Check-Postgres)) { exit 1 }

    Install-FrontendDeps
    Run-Migrations
    Seed-Data
    Build-Frontend

    # Detect all configured servers
    # 检测所有已配置的服务器
    $servers = @(Get-ServerList)
    Log-Info "Found $($servers.Count) server(s) to start / 检测到 $($servers.Count) 个服务器待启动"

    # Start each server instance
    foreach ($srv in $servers) {
        Start-ServerInstance -Server $srv
    }

    Start-FrontendDev

    $devPort = if ($env:FRONTEND_DEV_PORT) { $env:FRONTEND_DEV_PORT } else { "3000" }

    Write-Host ""
    Log-Step "=========================================="
    Log-Step "  HLL CRCON started successfully!"
    Log-Step "  HLL CRCON 启动成功！"
    Log-Step "=========================================="
    Write-Host ""
    if ($env:FRONTEND_MODE -eq "dev") {
        Log-Info "Frontend (dev):  http://localhost:$devPort"
    }
    foreach ($srv in $servers) {
        Log-Info "Server $($srv.ServerNumber):  http://localhost:$($srv.RconwebPort)  ($($srv.HllHost):$($srv.HllPort))"
    }
    if (-not $env:DONT_SEED_ADMIN_USER) {
        Log-Info "Admin login:     $(Get-SeedAdminUsername) / $(Get-SeedAdminPasswordHint)"
    } else {
        Log-Info "Admin login:     auto-seed disabled (DONT_SEED_ADMIN_USER is set)"
    }
    Write-Host ""
    Log-Info "Logs: $script:LogsDir"
    Log-Info "Stop: .\start.ps1 -Stop"
    Write-Host ""
    Log-Info "Press Ctrl+C to stop / 按 Ctrl+C 停止"

    # Keep script alive to maintain background processes
    try {
        while ($true) { Start-Sleep -Seconds 5 }
    } finally {
        Stop-AllServices
    }
}

# ============================================================================
# Stop all services / 停止所有服务
# ============================================================================
function Stop-AllServices {
    Log-Step "Stopping all services / 停止所有服务..."

    if (Test-Path $PidDir) {
        Get-ChildItem -Path $PidDir -Filter "*.pid" | ForEach-Object {
            $pidVal = (Get-Content $_.FullName -ErrorAction SilentlyContinue).Trim()
            $name = $_.BaseName
            if ($pidVal) {
                try {
                    $proc = Get-Process -Id ([int]$pidVal) -ErrorAction SilentlyContinue
                    if ($proc -and -not $proc.HasExited) {
                        Log-Info "Stopping $name (PID $pidVal)..."
                        Stop-Process -Id ([int]$pidVal) -Force -ErrorAction SilentlyContinue
                    }
                } catch {
                    # Process already exited
                }
            }
            Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
        }
    }

    # Also try to stop Docker if it was used
    $composeFile = Get-DockerComposeFile
    if ((Test-Path $composeFile) -and (Test-Command "docker")) {
        & docker compose -f $composeFile down 2>$null
    }

    Log-Info "All services stopped / 所有服务已停止"
}

# ============================================================================
# Main / 主入口
# ============================================================================
function Main {
    Write-Host ""
    Write-Host "============================================" -ForegroundColor Cyan
    Write-Host "  HLL CRCON Panel / 人间地狱 RCON 管理面板" -ForegroundColor Cyan
    Write-Host "============================================" -ForegroundColor Cyan
    Write-Host ""

    if ($Help) {
        Show-Help
        return
    }

    Load-Config
    if ($Status) {
        Show-Status
        return
    }

    if ($GenerateProxy) {
        Generate-ProxyConfig
        return
    }

    if ($PSBoundParameters.ContainsKey("BackupPath")) {
        Invoke-BackupRestore -Action "backup" -ArchivePath $BackupPath
        return
    }

    if ($PSBoundParameters.ContainsKey("RestorePath")) {
        Invoke-BackupRestore -Action "restore" -ArchivePath $RestorePath
        return
    }

    if ($Stop) {
        Stop-AllServices
        return
    }

    if ($Restart) {
        Stop-AllServices
    }

    # Override DEPLOY_MODE if -Mode was specified
    if ($Mode -ne "auto") {
        $env:DEPLOY_MODE = $Mode
    }

    # Validate critical config
    if (-not $env:HLL_HOST -or -not $env:HLL_PORT -or -not $env:HLL_PASSWORD) {
        Log-Error "HLL_HOST, HLL_PORT, and HLL_PASSWORD must be set in .env"
        Log-Error "请在 .env 中设置 HLL_HOST、HLL_PORT 和 HLL_PASSWORD"
        exit 1
    }

    Log-Info "Deploy mode: $($env:DEPLOY_MODE)"
    Log-Info "Game server: $($env:HLL_HOST):$($env:HLL_PORT)"

    switch ($env:DEPLOY_MODE) {
        "docker" { Start-Docker }
        "native" { Start-Native }
        default {
            Log-Error "Invalid DEPLOY_MODE: $($env:DEPLOY_MODE). Use 'docker' or 'native'."
            Log-Error "无效的 DEPLOY_MODE: $($env:DEPLOY_MODE)。请使用 'docker' 或 'native'。"
            exit 1
        }
    }
}

Main
