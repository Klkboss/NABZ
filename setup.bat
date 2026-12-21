@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js 22+ is required. & exit /b 1)
where npm.cmd >nul 2>&1 || (echo npm is required. & exit /b 1)
where uv >nul 2>&1 || (echo uv is required. See README.md for installation. & exit /b 1)

if not exist ".env" copy ".env.example" ".env" >nul || exit /b 1
echo Installing frontend dependencies...
call npm.cmd ci --no-audit --no-fund || exit /b 1

echo Installing Python 3.12 and backend dependencies via uv...
pushd "apps\api" || exit /b 1
uv sync --locked --group research
if errorlevel 1 (popd & exit /b 1)
echo Applying database migrations...
uv run --locked --group research alembic upgrade head
if errorlevel 1 (popd & exit /b 1)
popd

echo Setup complete. Run start.bat to launch NABZ.
exit /b 0
