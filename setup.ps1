<#
.SYNOPSIS
  Cài đặt nhanh WALL-E & EVE Desktop Pet trên Windows 10 / Windows 11 (64-bit) sau khi clone từ GitHub.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\setup.ps1
#>
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root

Write-Host "=== WALL-E & EVE Desktop Pet — Setup (Windows 10/11 64-bit) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Chưa cài Node.js (cần Node.js 20+ 64-bit). Tải tại https://nodejs.org rồi chạy lại setup.ps1."
}
Write-Host ("Node.js: " + (node -v)) -ForegroundColor Green

Write-Host "`n[1/3] Cài đặt gói Node / Electron..." -ForegroundColor Yellow
npm install

Write-Host "`n[2/3] Kiểm tra Python để bật ra lệnh giọng nói tiếng Việt (tuỳ chọn)..." -ForegroundColor Yellow
if (Get-Command python -ErrorAction SilentlyContinue) {
  try {
    python -m pip install --user --quiet SpeechRecognition
    Write-Host "Đã cài SpeechRecognition cho nhận diện giọng nói tiếng Việt." -ForegroundColor Green
  } catch {
    Write-Host "Bỏ qua cài đặt SpeechRecognition (vẫn dùng chat chữ & giọng đọc bình thường)." -ForegroundColor DarkYellow
  }
} else {
  Write-Host "Không thấy Python — bỏ qua STT giọng nói (vẫn dùng chat chữ & giọng đọc bình thường)." -ForegroundColor DarkYellow
}

Write-Host "`n[3/3] Tạo shortcut Desktop & Tự khởi động cùng Windows..." -ForegroundColor Yellow
powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root '.tools\install-pet-startup.ps1') -DesktopShortcut

Write-Host "`nHoàn tất! Bạn có thể bấm đúp icon 'WALL-E & EVE Desktop Pet' trên Desktop hoặc chạy: npm run pet" -ForegroundColor Cyan
