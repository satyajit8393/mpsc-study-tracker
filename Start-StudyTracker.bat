@echo off
title MPSC Study Tracker - Server
cd /d "%~dp0"
echo Starting MPSC Study Tracker...
start "MPSC Study Tracker Server" cmd /k "npm run dev"
timeout /t 4 /nobreak >nul
start "" http://localhost:5173
echo.
echo The app is starting in your browser at http://localhost:5173
echo A separate window titled "MPSC Study Tracker Server" is running the server.
echo Leave that window open while you use the app.
echo To stop it later, double-click Stop-StudyTracker.bat
echo.
pause
