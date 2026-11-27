@echo off
title Cyclone AI Launcher (SIH26070)
echo ===================================================
echo     Launching Cyclone AI System (SIH26070)
echo ===================================================
echo.
echo [1/2] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "Cyclone AI - Backend" cmd /k "cd /d "%~dp0" && .\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

echo [2/2] Starting React Vite Frontend on http://127.0.0.1:5173 ...
start "Cyclone AI - Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo Waiting 4 seconds for servers to initialize...
timeout /t 4 /nobreak >nul

echo Opening Cyclone AI in your default web browser...
start http://127.0.0.1:5173

echo.
echo Cyclone AI is now running!
echo - Frontend Dashboard: http://127.0.0.1:5173
echo - Backend API Docs:   http://127.0.0.1:8000/docs
echo.
pause

