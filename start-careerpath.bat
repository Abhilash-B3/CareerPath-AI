@echo off
setlocal enabledelayedexpansion

echo ============================================================
echo   CareerPath AI - Local Self-Contained Startup (Windows)
echo ============================================================

cd /d "%~dp0"

if not exist ".env" if exist ".env.example" (
  echo [INFO] Creating .env from .env.example...
  copy /y ".env.example" ".env" >nul
)
if not exist "python-ml-service\.env" if exist "python-ml-service\.env.example" (
  echo [INFO] Creating python-ml-service\.env from .env.example...
  copy /y "python-ml-service\.env.example" "python-ml-service\.env" >nul
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  pause
  exit /b 1
)

if exist ".env" if exist "python-ml-service\.env" (
  node -e "const fs=require('fs');const r=fs.readFileSync('.env','utf8');const m=r.match(/^ML_SERVICE_API_TOKEN=(.*)$/m);if(m&&m[1].trim()){const tok=m[1].trim();let p=fs.readFileSync('python-ml-service/.env','utf8');p=/^ML_SERVICE_API_TOKEN=/m.test(p)?p.replace(/^ML_SERVICE_API_TOKEN=.*$/m,'ML_SERVICE_API_TOKEN='+tok):p+'\nML_SERVICE_API_TOKEN='+tok+'\n';fs.writeFileSync('python-ml-service/.env',p);}"
)

if not exist "node_modules" (
  echo [INFO] Installing Node.js dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo [INFO] Initializing local SQLite database and verifying schema...
call npm run db:init
if errorlevel 1 (
  echo [ERROR] SQLite database initialization failed.
  pause
  exit /b 1
)

where python >nul 2>nul
if %errorlevel%==0 (
  if not exist "python-ml-service\.venv\Scripts\python.exe" (
    echo [INFO] Creating Python virtual environment in python-ml-service\.venv...
    python -m venv python-ml-service\.venv
    python-ml-service\.venv\Scripts\python.exe -m pip install -r python-ml-service\requirements.txt
  )
  if exist "python-ml-service\.venv\Scripts\python.exe" (
    echo [INFO] Starting Python FastAPI ML Service on http://127.0.0.1:8001 ...
    start "CareerPath Python ML Service" /D "%~dp0python-ml-service" cmd /k ".venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8001"
  )
) else (
  echo [WARN] Python not found in PATH. Main app will run without ML microservice.
)

echo [INFO] Waiting for local services and launching http://localhost:3000 when ready...
start "" /b powershell -NoProfile -Command "$deadline=(Get-Date).AddSeconds(35); while((Get-Date) -lt $deadline){ try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/health' -TimeoutSec 2; if($r.StatusCode -eq 200){ Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Milliseconds 750 }"

echo [INFO] Starting CareerPath AI server on http://localhost:3000 ...
call npm run dev
