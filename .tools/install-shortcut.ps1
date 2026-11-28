<#
  Create (or remove) the desktop shortcuts for the app window.

    .\install-shortcut.ps1            # "JARVIS - WALL-E & EVE" + "JARVIS - EVE" on the Desktop
    .\install-shortcut.ps1 -Remove    # delete them again

  The shortcuts call powershell.exe -File .tools\desktop.ps1 -Char <walle|eve>, so a double click
  starts the hidden web server if needed and opens the app window.
#>
[CmdletBinding()]
param([switch]$Remove)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$desktopDir = [Environment]::GetFolderPath('Desktop')
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$launcher = Join-Path $root '.tools\desktop.ps1'

$icon = $ps
foreach ($p in @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe")) {
  if ($p -and (Test-Path -LiteralPath $p)) { $icon = $p; break }
}

$entries = @(
  @{ Name = 'JARVIS - WALL-E & EVE.lnk'; Char = 'walle' },
  @{ Name = 'JARVIS - EVE.lnk'; Char = 'eve' }
)

$shell = New-Object -ComObject WScript.Shell
foreach ($e in $entries) {
  $path = Join-Path $desktopDir $e.Name
  if ($Remove) {
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force; Write-Host "removed $path" }
    continue
  }
  $lnk = $shell.CreateShortcut($path)
  $lnk.TargetPath = $ps
  $lnk.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $launcher + '" -Char ' + $e.Char
  $lnk.WorkingDirectory = $root
  $lnk.IconLocation = "$icon,0"
  $lnk.Description = 'JARVIS 3D viewer — WALL·E & EVE'
  $lnk.Save()
  Write-Host "created $path"
}
