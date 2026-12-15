@echo off
setlocal enabledelayedexpansion
title OpenLingo — Free AI Language Tutor

echo.
echo ============================================================
echo   OpenLingo — Free Real-Time AI Language Tutor
echo   Powered by LiveKit Agents + LiveKit Cloud
echo ============================================================
echo.

cd /d "%~dp0"

:: 1. Check prerequisites
where uv >nul 2>nul
if errorlevel 1 (
    echo [ERROR] 'uv' is not installed.
    echo Install it with: powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
    pause
    exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed. Download LTS from https://nodejs.org/
    pause
    exit /b 1
)

:: 2. Bootstrap .env.local files from examples if missing
if not exist "agent\.env.local" (
    if exist "agent\.env.example" (
        copy "agent\.env.example" "agent\.env.local" >nul
        echo [SETUP] Created agent\.env.local from agent\.env.example
    )
)

if not exist "web\.env.local" (
    if exist "web\.env.example" (
        copy "web\.env.example" "web\.env.local" >nul
        echo [SETUP] Created web\.env.local from web\.env.example
    )
)

:: 3. Install Python dependencies (fast via uv)
echo [1/4] Syncing Python agent dependencies...
pushd agent
call uv sync
if errorlevel 1 (
    echo [ERROR] Failed to sync Python dependencies in agent\
    popd
    pause
    exit /b 1
)

:: Download LiveKit turn-detector / VAD model weights once
echo [2/4] Ensuring LiveKit VAD and turn-detection models are ready...
call uv run src/agent.py download-files
popd

:: 4. Install Node dependencies if needed
echo [3/4] Checking web app dependencies...
pushd web
if not exist "node_modules" (
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install web dependencies.
        popd
        pause
        exit /b 1
    )
)
popd

:: 5. Launch Python voice agent and Next.js web app in separate windows
echo [4/4] Starting OpenLingo Agent and Web App...
start "OpenLingo Voice Agent" cmd /k "cd /d "%~dp0agent" && uv run src/agent.py dev"
start "OpenLingo Web App" cmd /k "cd /d "%~dp0web" && npm run dev"

timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"

echo.
echo OpenLingo is starting at http://localhost:3000
echo If this is your first run, follow the 3-step Setup Wizard in your browser
echo to paste your free LiveKit Cloud keys (no credit card required).
echo.
pause
