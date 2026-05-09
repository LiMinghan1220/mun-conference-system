@echo off
chcp 65001 >nul
echo ============================================
echo   MUN Conference Management System
echo   模拟联合国报名与会务管理系统
echo ============================================
echo.

cd /d "%~dp0"

echo [1/3] Installing backend dependencies...
cd backend
call npm install --omit=dev
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Backend dependencies installation failed.
    pause
    exit /b 1
)

echo [2/3] Building frontend...
cd ..\frontend
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Frontend dependencies installation failed.
    pause
    exit /b 1
)
call npx vite build
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Frontend build failed.
    pause
    exit /b 1
)

echo [3/3] Initializing database...
cd ..\backend
if not exist "data" mkdir data
if not exist "uploads" mkdir uploads
call node src/seed.js
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Database initialization failed.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   Deployment completed!
echo ============================================
echo.
echo   Start the server:
echo     cd backend
echo     node src/server.js
echo.
echo   Or use: start-server.bat
echo.
echo   Access: http://localhost:3000
echo   Default admin: admin / admin123  (change password after first login)
echo ============================================
pause
