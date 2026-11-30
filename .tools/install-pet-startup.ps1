param(
  [switch]$RemoveStartup,
  [switch]$DesktopShortcut
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$startupDir = [Environment]::GetFolderPath('Startup')
$desktopDir = [Environment]::GetFolderPath('Desktop')
$lnkName = 'WALL-E & EVE Desktop Pet.lnk'
$startupLnk = Join-Path $startupDir $lnkName
$desktopLnk = Join-Path $desktopDir $lnkName

$wsh = New-Object -ComObject WScript.Shell

function New-PetShortcut([string]$path) {
  $sc = $wsh.CreateShortcut($path)
  $sc.TargetPath = 'powershell.exe'
  $sc.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command `"Set-Location '$root'; node .tools/run-pet.mjs`""
  $sc.WorkingDirectory = $root
  $sc.WindowStyle = 7
  $iconPath = Join-Path $root 'assets\icon.ico'
  if (Test-Path $iconPath) { $sc.IconLocation = $iconPath }
  $sc.Description = 'WALL-E & EVE 3D Desktop Pet Overlay'
  $sc.Save()
}

if ($RemoveStartup) {
  if (Test-Path $startupLnk) { Remove-Item -Force $startupLnk }
  Write-Output "REMOVED: $startupLnk"
} else {
  New-PetShortcut $startupLnk
  Write-Output "STARTUP: $startupLnk"
}

if ($DesktopShortcut) {
  New-PetShortcut $desktopLnk
  Write-Output "DESKTOP: $desktopLnk"
}
