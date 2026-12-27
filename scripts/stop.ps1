param([switch]$Quiet)

$ErrorActionPreference = 'SilentlyContinue'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$pidDir = Join-Path $root '.runtime\pids'

if (Test-Path -LiteralPath $pidDir) {
    Get-ChildItem -LiteralPath $pidDir -Filter '*.pid' -File | ForEach-Object {
        $raw = (Get-Content -LiteralPath $_.FullName -Raw).Trim()
        if ($raw -match '^\d+$') {
            $process = Get-Process -Id ([int]$raw) -ErrorAction SilentlyContinue
            if ($process) {
                Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
                if (-not $Quiet) { Write-Host "  已停止 $($_.BaseName) (pid $($process.Id))" -ForegroundColor DarkGray }
            }
        }
        Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
    }
}

$urlFile = Join-Path $root '.runtime\url.txt'
if (Test-Path -LiteralPath $urlFile) { Remove-Item -LiteralPath $urlFile -Force -ErrorAction SilentlyContinue }
if (-not $Quiet) { Write-Host '甜序服务已停止。' -ForegroundColor DarkGray }
