# Launch a real server through desktop.ps1 on a free port, without opening a browser.
$ErrorActionPreference = 'Stop'
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$testPort = $listener.LocalEndpoint.Port
$listener.Stop()
$launcherTestState = @{ process = $null }
$oldPort = $env:PORT

function Start-Process {
  param($FilePath, $ArgumentList, $WorkingDirectory, $WindowStyle)
  $launcherTestState.process = Microsoft.PowerShell.Management\Start-Process `
    -FilePath $FilePath -ArgumentList $ArgumentList -WorkingDirectory $WorkingDirectory `
    -WindowStyle $WindowStyle -PassThru
}

try {
  $env:PORT = '19999'
  & (Join-Path $PSScriptRoot 'desktop.ps1') -Port $testPort -ServerOnly
  if (-not $launcherTestState.process) { throw 'Launcher did not start a server' }
  if ($env:PORT -ne '19999') { throw 'Launcher did not restore the parent PORT variable' }
  $response = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://127.0.0.1:$testPort/skins.json"
  if ($response.StatusCode -ne 200) { throw 'Custom port did not serve assets' }
  Write-Host "PASS: launcher serves custom port $testPort and restores parent PORT"
} finally {
  if ($launcherTestState.process) { $launcherTestState.process.Kill(); $launcherTestState.process.WaitForExit() }
  $env:PORT = $oldPort
}
