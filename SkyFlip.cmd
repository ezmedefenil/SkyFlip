@echo off
setlocal
cd /d "%~dp0"
node.exe src\build.cjs
if errorlevel 1 (
  echo Install Node.js 22 or later from https://nodejs.org/
  pause
  exit /b 1
)
call outputs\SkyFlip.cmd
