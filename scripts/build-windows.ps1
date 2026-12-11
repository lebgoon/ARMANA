# ARMANA AI — Native Windows x64 Installer Build Script
$ErrorActionPreference = "Stop"

Write-Host "=== ARMANA AI Windows x64 Installer Build ===" -ForegroundColor Magenta

if (-not (Test-Path "node_modules")) {
  Write-Host "Installing npm dependencies..." -ForegroundColor Cyan
  npm install
}

Write-Host "Ensuring Electron and electron-builder are installed..." -ForegroundColor Cyan
npm install --save-dev electron electron-builder

Write-Host "Generating Windows ICO and NSIS assets..." -ForegroundColor Cyan
node scripts/generate-win-assets.mjs

Write-Host "Building frontend + Electron main process..." -ForegroundColor Cyan
npm run build
npm run electron:build

Write-Host "Packaging ARMANA-Setup.exe via NSIS..." -ForegroundColor Cyan
npx electron-builder --win nsis --x64

Write-Host "Done! Installer available in release\ARMANA-Setup.exe" -ForegroundColor Green
