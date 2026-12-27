param(
    [switch]$Rebuild,
    [switch]$ResetData,
    [switch]$Dev
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$runtime = Join-Path $root '.runtime'
$logs = Join-Path $runtime 'logs'
$pidDir = Join-Path $runtime 'pids'
$dataDir = Join-Path $root 'data'
$frontend = Join-Path $root 'frontend'
$tmpDir = Join-Path $root '.tmp'
$frontPort = if ($Dev) { 5180 } else { 4180 }
$frontUrl = "http://127.0.0.1:$frontPort"

function Step([string]$text) { Write-Host "`n== $text ==" -ForegroundColor Cyan }
function Fail([string]$message) { Write-Host "`n[启动失败] $message" -ForegroundColor Red; throw $message }
function PortBusy([int]$port) {
    return $null -ne (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1)
}
function Wait-Http([string]$url, [int]$seconds, $process) {
    $deadline = (Get-Date).AddSeconds($seconds)
    do {
        if ($process -and $process.HasExited) { return $false }
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2 -ErrorAction Stop
            if ($response.StatusCode -eq 200) { return $true }
        } catch { }
        Start-Sleep -Milliseconds 900
    } while ((Get-Date) -lt $deadline)
    return $false
}

Step '清理上一次运行的服务'
& (Join-Path $PSScriptRoot 'stop.ps1') -Quiet
Start-Sleep -Milliseconds 800

foreach ($tool in @('java', 'node')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "未找到 $tool，请先安装并配置 PATH。" }
}
New-Item -ItemType Directory -Force -Path $runtime, $logs, $pidDir, $dataDir, $tmpDir | Out-Null

Step '探测 Redis（项目运行必需）'
$probeJson = (& node (Join-Path $PSScriptRoot 'redis-helper.mjs') probe | Out-String).Trim()
$probe = if ($probeJson) { $probeJson | ConvertFrom-Json } else { $null }
if (-not $probe -or -not $probe.available) {
    Fail "未检测到可用 Redis。请先启动 Redis 5+，并通过 SWEET_REDIS_HOST / SWEET_REDIS_PORT / SWEET_REDIS_PASSWORD 配置连接。$(if ($probe) { $probe.error } else { '' })"
}
$env:SWEET_REDIS_ENABLED = 'true'
$env:SWEET_REDIS_HOST = [string]$probe.host
$env:SWEET_REDIS_PORT = [string]$probe.port
$env:SWEET_REDIS_PASSWORD = [string]$probe.password
$env:SWEET_REDIS_DATABASE = if ($env:SWEET_REDIS_DATABASE) { $env:SWEET_REDIS_DATABASE } else { '2' }
Write-Host "  Redis 已连接：$($probe.host):$($probe.port) · 版本 $($probe.version) · DB $($env:SWEET_REDIS_DATABASE)" -ForegroundColor Green

if ($ResetData) {
    Step '重置演示数据库与 Redis 项目键'
    $resolvedData = (Resolve-Path -LiteralPath $dataDir).Path
    if (-not $resolvedData.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) { Fail '数据目录不在项目内，已取消重置。' }
    Get-ChildItem -LiteralPath $resolvedData -File -ErrorAction SilentlyContinue | Where-Object {
        $_.Name -like 'sweet-*.mv.db' -or $_.Name -like 'sweet-*.trace.db' -or $_.Name -like 'sweet-*.lock.db'
    } | ForEach-Object {
        Write-Host "  移除 $($_.Name)" -ForegroundColor DarkGray
        Remove-Item -LiteralPath $_.FullName -Force
    }
    $flushJson = (& node (Join-Path $PSScriptRoot 'redis-helper.mjs') flush-namespace 'sweetory:' | Out-String).Trim()
    $flush = if ($flushJson) { $flushJson | ConvertFrom-Json } else { $null }
    if ($flush -and $flush.available) { Write-Host "  已清理 Redis 项目键 $($flush.deleted) 个" -ForegroundColor DarkGray }
}

$serviceDefs = @(
    @{ Name = 'sweet-auth';    Port = 9101; Jar = 'backend\sweet-auth\target\sweet-auth-1.0.0.jar' },
    @{ Name = 'sweet-catalog'; Port = 9102; Jar = 'backend\sweet-catalog\target\sweet-catalog-1.0.0.jar' },
    @{ Name = 'sweet-booking'; Port = 9103; Jar = 'backend\sweet-booking\target\sweet-booking-1.0.0.jar' },
    @{ Name = 'sweet-trade';   Port = 9104; Jar = 'backend\sweet-trade\target\sweet-trade-1.0.0.jar' },
    @{ Name = 'sweet-gateway'; Port = 9100; Jar = 'backend\sweet-gateway\target\sweet-gateway-1.0.0.jar' }
)

$needBackendBuild = $Rebuild -or (@($serviceDefs | Where-Object { -not (Test-Path -LiteralPath (Join-Path $root $_.Jar)) }).Count -gt 0)
if ($needBackendBuild) {
    Step '构建后端微服务（Maven）'
    Push-Location $root
    try {
        & mvn.cmd -q -DskipTests package
        if ($LASTEXITCODE -ne 0) { Fail '后端 Maven 构建失败，请查看上方输出。' }
    } finally { Pop-Location }
}

$needFrontendBuild = $Rebuild -or -not (Test-Path -LiteralPath (Join-Path $frontend 'dist\index.html'))
if ($needFrontendBuild -or -not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) {
    Step '安装并构建前端（Vue 3 + TypeScript + Vite）'
    Push-Location $frontend
    try {
        if (-not (Test-Path -LiteralPath 'node_modules')) {
            & npm.cmd install --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { Fail '前端依赖安装失败，请检查网络或 npm 配置。' }
        }
        if ($needFrontendBuild) {
            # esbuild 在部分 Windows 沙箱用户下无法清理系统临时目录，改用项目内临时目录
            $env:TEMP = $tmpDir
            $env:TMP = $tmpDir
            & npm.cmd run build
            if ($LASTEXITCODE -ne 0) { Fail '前端构建失败，请查看上方类型检查输出。' }
        }
    } finally { Pop-Location }
}

foreach ($port in @(9100, 9101, 9102, 9103, 9104, $frontPort)) {
    if (PortBusy $port) { Fail "端口 $port 正被其他进程占用，请先关闭占用该端口的程序。" }
}

Step '启动五个后端微服务（SSM + Spring Cloud Gateway + OpenFeign）'
$env:SWEET_DATA_DIR = $dataDir
$env:SWEET_INTERNAL_KEY = if ($env:SWEET_INTERNAL_KEY) { $env:SWEET_INTERNAL_KEY } else { 'sweetory-internal-2026' }
foreach ($service in $serviceDefs) {
    $out = Join-Path $logs "$($service.Name).out.log"
    $err = Join-Path $logs "$($service.Name).err.log"
    $jarPath = Join-Path $root $service.Jar
    $process = Start-Process -FilePath 'java' -ArgumentList @('-Dfile.encoding=UTF-8', '-Duser.timezone=Asia/Shanghai', '-jar', $jarPath) -WorkingDirectory $root `
        -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
    Set-Content -LiteralPath (Join-Path $pidDir "$($service.Name).pid") -Value $process.Id -Encoding ascii
    Write-Host "  启动 $($service.Name) · pid $($process.Id) · 端口 $($service.Port)" -ForegroundColor DarkGray
    Start-Sleep -Milliseconds 500
}

foreach ($service in $serviceDefs) {
    $healthUrl = "http://127.0.0.1:$($service.Port)/actuator/health"
    $healthPid = [int](Get-Content -LiteralPath (Join-Path $pidDir "$($service.Name).pid") -ErrorAction SilentlyContinue | Select-Object -First 1)
    $process = Get-Process -Id $healthPid -ErrorAction SilentlyContinue
    if (-not (Wait-Http $healthUrl 80 $process)) {
        Write-Host "  $($service.Name) 启动日志：" -ForegroundColor Yellow
        Get-Content -LiteralPath (Join-Path $logs "$($service.Name).out.log") -Tail 30 -ErrorAction SilentlyContinue
        Get-Content -LiteralPath (Join-Path $logs "$($service.Name).err.log") -Tail 12 -ErrorAction SilentlyContinue
        & (Join-Path $PSScriptRoot 'stop.ps1') -Quiet
        Fail "$($service.Name) 未能在规定时间内通过健康检查。"
    }
    Write-Host "  $($service.Name) 健康检查通过（$($service.Port)）" -ForegroundColor Green
}

Step '启动前端'
$viteBin = Join-Path $frontend 'node_modules\vite\bin\vite.js'
$viteArgs = if ($Dev) { @($viteBin, '--host', '127.0.0.1', '--port', "$frontPort") } else { @($viteBin, 'preview', '--host', '127.0.0.1', '--port', "$frontPort") }
$frontOut = Join-Path $logs 'frontend.out.log'
$frontErr = Join-Path $logs 'frontend.err.log'
$frontProcess = Start-Process -FilePath 'node' -ArgumentList $viteArgs -WorkingDirectory $frontend `
    -RedirectStandardOutput $frontOut -RedirectStandardError $frontErr -WindowStyle Hidden -PassThru
Set-Content -LiteralPath (Join-Path $pidDir 'frontend.pid') -Value $frontProcess.Id -Encoding ascii
if (-not (Wait-Http $frontUrl 30 $frontProcess)) {
    Get-Content -LiteralPath $frontOut -Tail 20 -ErrorAction SilentlyContinue
    Get-Content -LiteralPath $frontErr -Tail 20 -ErrorAction SilentlyContinue
    & (Join-Path $PSScriptRoot 'stop.ps1') -Quiet
    Fail '前端服务未能启动。'
}
Set-Content -LiteralPath (Join-Path $runtime 'url.txt') -Value $frontUrl -Encoding ascii

Write-Host @"

============================================================
  甜序 Sweetory · 手作甜点预约平台 已启动
============================================================
  顾客端 / 管理后台： $frontUrl
  网关 API：          http://127.0.0.1:9100
  Redis：             $($probe.host):$($probe.port) · DB $($env:SWEET_REDIS_DATABASE)
  微服务健康检查：     9100 网关 · 9101 账号 · 9102 目录 · 9103 预约 · 9104 交易
  日志目录：          $logs
  停止服务：          powershell -NoProfile -ExecutionPolicy Bypass -File scripts\stop.ps1

  演示账号（密码均为 123456）：
    顾客：   customer    林小满
    管理员： admin       甜序主理人（登录后进入 /admin）

  说明：支付为演示用模拟支付，不产生真实扣款。
============================================================
"@ -ForegroundColor Green
