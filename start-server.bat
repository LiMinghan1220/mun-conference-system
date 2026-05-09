@echo off
chcp 65001 >nul
cd /d "%~dp0\backend"
echo Starting MUN Conference System...
echo Access: http://localhost:3000
echo.
node src/server.js
pause
