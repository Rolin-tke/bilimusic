@echo off
cd /d "%~dp0"
title BiliMusic

set "NODE_EXE="
where node >nul 2>nul
if not errorlevel 1 set "NODE_EXE=node"

if not defined NODE_EXE (
  for /f "delims=" %%N in ('dir /b /s "%USERPROFILE%\.workbuddy\binaries\node\versions\*\node.exe" 2^>nul') do (
    if not defined NODE_EXE set "NODE_EXE=%%N"
  )
)

if not defined NODE_EXE (
  echo.
  echo [ERROR] Node runtime not found.
  echo Expected at: %USERPROFILE%\.workbuddy\binaries\node\versions
  echo No installation or admin rights are needed if WorkBuddy is installed.
  echo.
  pause
  exit /b 1
)

echo Starting BiliMusic with: %NODE_EXE%
echo Opening http://localhost:3000
start "" http://localhost:3000
"%NODE_EXE%" server.js
pause
