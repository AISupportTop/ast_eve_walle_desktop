# Runtime check — boots the static server and drives viewer.html in headless Chrome.
# Verifies that the rigged model + baked clips really load (HUD text) and captures a screenshot.
#
#   .\worker\runtime-check.ps1                 # port 8770, 20 s budget
#   .\worker\runtime-check.ps1 -Port 8771 -Budget 30000
[CmdletBinding()]
param(
  [int]$Port = 8770,
  [int]$Budget = 20000,
  [string]$Chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force -Path $out | Out-Null

if (-not (Test-Path -LiteralPath $Chrome)) {
  $alt = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
  if (Test-Path -LiteralPath $alt) { $Chrome = $alt } else { throw "no Chromium browser found" }
}

$env:PORT = "$Port"
$srv = Start-Process -FilePath 'node' -ArgumentList 'server.js' -WorkingDirectory $root -PassThru -WindowStyle Hidden
$profile = Join-Path $env:TEMP ('jarvis-chrome-' + [guid]::NewGuid().ToString('N'))
$dom = Join-Path $out 'runtime-dom.html'
$png = Join-Path $out 'runtime-viewer.png'
$log = Join-Path $out 'runtime-result.txt'

try {
  $up = $false
  for ($i = 0; $i -lt 40; $i++) {
    try {
      $r = Invoke-WebRequest "http://127.0.0.1:$Port/skins.json" -UseBasicParsing -TimeoutSec 2
      if ($r.StatusCode -eq 200) { $up = $true; break }
    } catch { }
    Start-Sleep -Milliseconds 250
  }
  if (-not $up) { throw "server did not start on port $Port" }

  $ErrorActionPreference = 'Continue'
  & $Chrome --headless=new --no-first-run --no-default-browser-check `
    --enable-unsafe-swiftshader --use-angle=swiftshader --disable-gpu-sandbox `
    "--user-data-dir=$profile" --window-size=1280,900 `
    "--virtual-time-budget=$Budget" "--screenshot=$png" --dump-dom `
    "http://127.0.0.1:$Port/viewer.html" 2>$null | Out-File -Encoding utf8 $dom
  $chromeExit = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'

  $domBytes = if (Test-Path $dom) { (Get-Item $dom).Length } else { 0 }
  Write-Host "chrome exit=$chromeExit dom=$domBytes bytes"

  $html = Get-Content -LiteralPath $dom -Raw
  $pick = {
    param($id)
    $m = [regex]::Match($html, 'id="' + $id + '"[^>]*>([^<]*)<')
    if ($m.Success) { $m.Groups[1].Value.Trim() } else { '(missing)' }
  }

  $barState = if ($html -match 'id="bakedBar" style="[^"]*display:\s*flex') { 'visible' } else { 'hidden' }
  $shotKb = if (Test-Path $png) { [math]::Round((Get-Item $png).Length / 1024) } else { 0 }

  $lines = @(
    "model      : $(& $pick 'mName')",
    "tam giac   : $(& $pick 'mTris')",
    "animation  : $(& $pick 'mClip')",
    "dang phat  : $(& $pick 'mPlaying')",
    "skin       : $(& $pick 'mSkin')",
    "k0..k3     : " + (([regex]::Matches($html, 'id="k[0-3]"') | Measure-Object).Count) + ' buttons',
    "bakedBar   : $barState",
    "screenshot : $png ($shotKb KB)",
    "dom        : $dom"
  )
  $lines | Out-File -Encoding utf8 $log
  $lines | ForEach-Object { Write-Host $_ }

  if ($(& $pick 'mName') -notmatch 'rigged') { throw "viewer did not report the rigged model" }
  if ($(& $pick 'mClip') -notmatch 'Wave') { throw "HUD does not list Wave clip" }
  if ($(& $pick 'mPlaying') -eq '(missing)') { throw "mPlaying field missing" }
  Write-Host "RUNTIME OK"
}
catch {
  "FAILED: $($_.Exception.Message)" | Out-File -Encoding utf8 -Append $log
  Write-Host "RUNTIME FAILED: $($_.Exception.Message)"
  exit 1
}
finally {
  if ($srv -and -not $srv.HasExited) { Stop-Process -Id $srv.Id -Force -ErrorAction SilentlyContinue }
  Remove-Item -LiteralPath $profile -Recurse -Force -ErrorAction SilentlyContinue
}
