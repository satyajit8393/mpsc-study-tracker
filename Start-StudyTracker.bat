@echo off
title MPSC Study Tracker - Server
cd /d "%~dp0"
rem Already running? Just open it (a second copy would fail: port 5173 is fixed).
netstat -ano | findstr /r /c:":5173 .*LISTENING" >nul
if not errorlevel 1 (
  echo MPSC Study Tracker is already running. Opening http://localhost:5173 ...
  start "" http://localhost:5173
  exit /b 0
)
echo Starting MPSC Study Tracker (building latest version first, a few seconds)...
start "MPSC Study Tracker Server" cmd /k "npm run start"
timeout /t 10 /nobreak >nul
start "" http://localhost:5173
echo.
echo The app is starting in your browser at http://localhost:5173
echo A separate window titled "MPSC Study Tracker Server" is running the server.
echo Leave that window open while you use the app.
echo To stop it later, double-click Stop-StudyTracker.bat
echo.
pause
