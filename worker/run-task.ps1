# Worker runner — dispatches one task brief to Codex CLI (non-interactive).
#
#   .\worker\run-task.ps1 -Task W01-rig-clips
#   .\worker\run-task.ps1 -Task W01-rig-clips -Sandbox read-only
#
# Contract with the brain (Cline):
#   * brief  : worker/tasks/<Task>.md   (scope, DoD, verification commands)
#   * log    : worker/logs/<Task>-<stamp>.log  (full transcript)
#   * report : worker/out/<Task>-<stamp>.md    (final worker message)
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Task,
  [ValidateSet('read-only', 'workspace-write', 'danger-full-access')][string]$Sandbox = 'workspace-write',
  [string]$Model = 'gpt-6.1-sol',
  [switch]$Ephemeral
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$brief = Join-Path $PSScriptRoot "tasks\$Task.md"
if (-not (Test-Path -LiteralPath $brief)) { throw "task brief not found: $brief" }

$logs = Join-Path $PSScriptRoot 'logs'
$outs = Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force -Path $logs, $outs | Out-Null

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$log = Join-Path $logs "$Task-$stamp.log"
$report = Join-Path $outs "$Task-$stamp.md"
$prompt = Get-Content -LiteralPath $brief -Raw -Encoding UTF8

$codexArgs = @(
  'exec',
  '-C', $root,
  '--skip-git-repo-check',
  '-s', $Sandbox,
  '--color', 'never',
  '-m', $Model,
  '-o', $report
)
if ($Ephemeral) { $codexArgs += '--ephemeral' }
# Prompt goes through stdin (`-`), never argv: the codex.ps1 shim re-parses arguments, so briefs
# containing quotes/backticks/parentheses would otherwise be split into bogus CLI options.
$codexArgs += '-'

# UTF-8 for the stdin pipe, otherwise Vietnamese text arrives as mojibake.
try {
  $prevOutEnc = [Console]::OutputEncoding
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
} catch { }

$ErrorActionPreference = 'Continue'
Push-Location -LiteralPath $root
try {
  # `*>` keeps native stderr out of the PowerShell error stream (avoids NativeCommandError noise).
  $prompt | & codex @codexArgs *> $log
  $exit = $LASTEXITCODE
}
finally {
  Pop-Location
  if ($prevOutEnc) { [Console]::OutputEncoding = $prevOutEnc }
}

Write-Host ""
Write-Host "task   : $Task"
Write-Host "sandbox: $Sandbox"
Write-Host "exit   : $exit"
Write-Host "log    : $log"
Write-Host "report : $report"
if ($null -eq $exit) { $exit = 1 }
exit $exit
