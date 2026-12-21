@echo off
setlocal
cd /d "%~dp0"
where uv >nul 2>&1 || (echo uv is required. Run setup.bat first. & exit /b 1)
if not exist "node_modules\.bin\next.cmd" (echo Run setup.bat first. & exit /b 1)
if not exist "apps\api\.venv\Scripts\python.exe" (echo Run setup.bat first. & exit /b 1)

pushd "apps\api" || exit /b 1
uv run --locked --group research alembic upgrade head
if errorlevel 1 (popd & exit /b 1)
popd

set NEXT_TELEMETRY_DISABLED=1
call npm.cmd run build
if errorlevel 1 exit /b 1
node "%~dp0scripts\start.mjs"
exit /b %errorlevel%
