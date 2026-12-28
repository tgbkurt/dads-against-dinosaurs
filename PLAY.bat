@echo off
setlocal
cd /d "%~dp0"
rem Node may be missing from PATH when started by double-click, so look for it directly.
set "NODE=%~dp0..\tools\node-v22.24.0-win-x64\node.exe"
if not exist "%NODE%" (
  where node >nul 2>nul
  if errorlevel 1 (
    echo Node.js was not found. Expected it here:
    echo   %NODE%
    pause
    exit /b 1
  )
  set "NODE=node"
)
echo D.A.D is starting. Keep this window open while you play.
"%NODE%" "scripts\play.mjs"
echo.
echo The game has stopped.
pause
