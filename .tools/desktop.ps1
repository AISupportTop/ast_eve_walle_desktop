<#
  Launch the JARVIS / WALL·E & EVE viewer as a real desktop app window.

    .\desktop.ps1                 # WALL·E, 1280x860 app window
    .\desktop.ps1 -Char eve       # EVE straight away
    .\desktop.ps1 -Fullscreen     # borderless fullscreen
    .\desktop.ps1 -Stop           # stop the background web server
    .\desktop.ps1 -Port 8875 -ServerOnly # start the server without opening a window

  What it does:
    1. reuses the static server on 127.0.0.1:8765, starting `node server.js` hidden if needed
    2. opens Chrome/Edge in --app mode with a dedicated profile, so there is no tab bar
       and no address bar — the viewer looks like a native window
    3. passes ?char=walle|eve so the right character is on screen from the first frame

  The desktop shortcuts are created by .tools\install-shortcut.ps1 (npm run shortcut).
#>
[CmdletBinding()]
param(
  [ValidateSet('walle', 'eve')][string]$Char = 'walle',
  [switch]$Fullscreen,
  [switch]$Stop,
  [switch]$ServerOnly,
  [ValidateRange(1, 65535)][int]$Port = 8765,
  [int]$DebugPort = 0
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest progress bars pollute the output
$root = Split-Path -Parent $PSScriptRoot
$base = "http://127.0.0.1:$Port"
$url = "$base/viewer.html?char=$Char"

function Get-Node {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd) { throw 'node.exe not found in PATH — install Node.js or run from the project folder' }
  return $cmd.Source
}

function Get-Browser {
  $candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
  )
  foreach ($p in $candidates) { if ($p -and (Test-Path -LiteralPath $p)) { return $p } }
  throw 'Chrome or Edge not found — the app window needs one of them'
}

function Test-Server {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "$base/skins.json"
    return ($r.StatusCode -eq 200)
  } catch { return $false }
}

if ($Stop) {
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if (-not $conns) { Write-Host "nothing is listening on port $Port"; exit 0 }
  $conns | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object {
    Write-Host ("stopping pid {0}" -f $_)
    Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
  }
  exit 0
}

if (-not (Test-Server)) {
  $node = Get-Node
  Write-Host "starting web server (node server.js, port $Port)"
  $previousPort = $env:PORT
  try {
    $env:PORT = [string]$Port
    Start-Process -FilePath $node -ArgumentList 'server.js' -WorkingDirectory $root -WindowStyle Hidden | Out-Null
  } finally {
    $env:PORT = $previousPort
  }
  for ($i = 0; $i -lt 40 -and -not (Test-Server); $i++) { Start-Sleep -Milliseconds 250 }
  if (-not (Test-Server)) { throw "server did not answer on $base" }
} else {
  Write-Host "web server already running on port $Port"
}

if ($ServerOnly) { Write-Host "server ready on $base"; exit 0 }

$browser = Get-Browser
$profileDir = Join-Path $env:LOCALAPPDATA 'JARVIS-WALLE\app-profile'
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null

$browserArgs = @(
  "--app=$url",
  '--window-size=1280,860',
  "--user-data-dir=$profileDir",
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-features=Translate,MediaRouter'
)
if ($Fullscreen) { $browserArgs += '--start-fullscreen' }
if ($DebugPort -gt 0) { $browserArgs += "--remote-debugging-port=$DebugPort" }

Write-Host ("opening {0}  ->  {1}" -f $Char, $url)
Start-Process -FilePath $browser -ArgumentList $browserArgs | Out-Null
Start-Sleep -Milliseconds 800
Write-Host 'app window launched. Close the window to quit; the web server keeps running (use -Stop).'
