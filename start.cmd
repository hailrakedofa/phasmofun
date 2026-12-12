@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 22+ is required.
  pause
  exit /b 1
)
if not exist "node_modules\three\package.json" (
  echo Run npm.cmd ci --ignore-scripts --no-audit --no-fund first.
  pause
  exit /b 1
)
call npm.cmd start
if errorlevel 1 pause
