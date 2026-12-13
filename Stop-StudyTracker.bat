@echo off
title MPSC Study Tracker - Stop
echo Stopping MPSC Study Tracker server (port 5173)...
set FOUND=0
for /f "tokens=5" %%p in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do (
    taskkill /PID %%p /F >nul 2>&1
    set FOUND=1
)
if "%FOUND%"=="1" (
    echo Server stopped.
) else (
    echo No server was running on port 5173.
)
echo.
pause
