# Worker task board + live progress for the Codex workers.
#
#   .\worker\status.ps1            # recent tasks, pids, tail of each log
#   .\worker\status.ps1 -Tail 40   # more log lines
[CmdletBinding()]
param([int]$Tail = 12)

$logs = Join-Path $PSScriptRoot 'logs'
$outs = Join-Path $PSScriptRoot 'out'

Write-Host '=== TASK BRIEFS ==='
Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'tasks') -Filter '*.md' -ErrorAction SilentlyContinue |
  ForEach-Object { Write-Host ('  ' + $_.BaseName) }

Write-Host ''
Write-Host '=== RUNS (newest first) ==='
$runs = Get-ChildItem -LiteralPath $logs -Filter '*.pid' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending
if (-not $runs) { Write-Host '  (no runs yet)' }

foreach ($f in $runs) {
  $procId = (Get-Content -LiteralPath $f.FullName -Raw).Trim()
  $alive = $null -ne (Get-Process -Id $procId -ErrorAction SilentlyContinue)
  $base = $f.BaseName
  $candidates = @(Get-ChildItem -LiteralPath $logs -Filter ($base + '*.log') -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notmatch '\.err\.log$' } | Sort-Object Length -Descending)
  $log = if ($candidates.Count) { $candidates[0].FullName } else { $null }
  $status = if ($alive) { 'RUNNING' } else { 'done   ' }
  Write-Host ("[{0}] {1}  pid={2}" -f $status, $base, $procId)

  if ($log) {
    if ($alive) {
      Get-Content -LiteralPath $log -Tail $Tail | ForEach-Object { Write-Host ('    | ' + $_) }
    } else {
      $summary = Select-String -LiteralPath $log -Pattern '^exit\s+:|^report\s+:' -ErrorAction SilentlyContinue
      if ($summary) { $summary | ForEach-Object { Write-Host ('    | ' + $_.Line) } }
      else { Get-Content -LiteralPath $log -Tail 4 | ForEach-Object { Write-Host ('    | ' + $_) } }
    }
  }
  Write-Host ''
}

$reports = Get-ChildItem -LiteralPath $outs -Filter '*.md' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 6
if ($reports) {
  Write-Host '=== WORKER REPORTS ==='
  $reports | ForEach-Object { Write-Host ('  ' + $_.FullName) }
}
