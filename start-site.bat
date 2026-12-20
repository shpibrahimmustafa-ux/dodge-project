@echo off
title Hellcat site
cd /d "%USERPROFILE%\Desktop\my projects\hellcat"
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js is not installed. Download LTS from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo [1/2] Installing libraries, first run only - 1-2 minutes ...
  call npm install
)
echo [2/2] Starting site. Keep this window open. Garage: http://localhost:5173/garage.html
call npm run dev -- --open
pause
