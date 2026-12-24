@echo off
setlocal
title SkyFlip - Local
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo SkyFlip needs Node.js 22 or later. https://nodejs.org/
  pause
  exit /b 1
)
if "%~1"=="--no-open" (
  node.exe "%~dp0app\desktop.cjs" --no-open
) else (
  node.exe "%~dp0app\desktop.cjs"
)
if errorlevel 1 pause
