@echo off
chcp 65001 >nul
cd /d "%~dp0"

set DEPLOY_DIR=mun-conference-deploy
set PACKAGE_NAME=mun-conference-system.zip

echo Packaging MUN Conference System for deployment...

if exist "%DEPLOY_DIR%" rd /s /q "%DEPLOY_DIR%"
if exist "%PACKAGE_NAME%" del /f /q "%PACKAGE_NAME%"

mkdir "%DEPLOY_DIR%"
mkdir "%DEPLOY_DIR%\backend"
mkdir "%DEPLOY_DIR%\frontend"

echo Copying backend...
xcopy /E /I /Y "backend\src" "%DEPLOY_DIR%\backend\src" >nul
xcopy /E /I /Y "backend\uploads" "%DEPLOY_DIR%\backend\uploads" >nul
copy /Y "backend\package.json" "%DEPLOY_DIR%\backend\" >nul
if not exist "%DEPLOY_DIR%\backend\data" mkdir "%DEPLOY_DIR%\backend\data"

echo Copying frontend source...
xcopy /E /I /Y "frontend\src" "%DEPLOY_DIR%\frontend\src" >nul
copy /Y "frontend\index.html" "%DEPLOY_DIR%\frontend\" >nul
copy /Y "frontend\package.json" "%DEPLOY_DIR%\frontend\" >nul
copy /Y "frontend\vite.config.ts" "%DEPLOY_DIR%\frontend\" >nul
copy /Y "frontend\tsconfig.json" "%DEPLOY_DIR%\frontend\" >nul

echo Copying deployment scripts...
copy /Y "deploy.bat" "%DEPLOY_DIR%\" >nul
copy /Y "start-server.bat" "%DEPLOY_DIR%\" >nul

echo Creating zip package...
powershell -NoProfile -Command "Compress-Archive -Path '%DEPLOY_DIR%' -DestinationPath '%PACKAGE_NAME%' -Force"

echo Cleaning up...
rd /s /q "%DEPLOY_DIR%"

echo.
echo Package created: %PACKAGE_NAME%
echo.
echo Deployment instructions:
echo   1. Extract %PACKAGE_NAME% to target server
echo   2. Run deploy.bat (one-time setup + build)
echo   3. Run start-server.bat to start the service
echo.
pause
