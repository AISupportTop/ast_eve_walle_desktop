# Starts one worker task in the background (Codex CLI), returns immediately.
#
#   .\worker\start-task.ps1 -Task W01-rig-clips
#   .\worker\status.ps1                     # poll progress
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Task,
  [ValidateSet('read-only', 'workspace-write', 'danger-full-access')][string]$Sandbox = 'workspace-write',
  [string]$Model = 'gpt-6.1-sol'
)

$ErrorActionPreference = 'Stop'
$logs = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$consoleLog = Join-Path $logs "$Task-$stamp.console.log"
$errLog = Join-Path $logs "$Task-$stamp.err.log"
$pidFile = Join-Path $logs "$Task-$stamp.pid"
$runner = Join-Path $PSScriptRoot 'run-task.ps1'

# NOTE: the runner writes its own transcript to worker/logs/<Task>-<stamp>.log.
# This launcher captures the runner's console stream separately (*.console.log).
$proc = Start-Process -FilePath 'powershell.exe' `
  -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $runner, '-Task', $Task, '-Sandbox', $Sandbox, '-Model', $Model) `
  -RedirectStandardOutput $consoleLog -RedirectStandardError $errLog `
  -WindowStyle Hidden -PassThru

Set-Content -LiteralPath $pidFile -Value $proc.Id -Encoding ASCII
Write-Host "started     : $Task"
Write-Host "pid         : $($proc.Id)"
Write-Host "console log : $consoleLog"
Write-Host "errlog      : $errLog"
Write-Host "transcript  : $logs\$Task-<stamp>.log"
