@echo off
setlocal
cd /d "%~dp0"
title TH luxsury - Ket noi website
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\configure-connection.ps1"
set "TASK_EXIT=%ERRORLEVEL%"
echo.
pause
exit /b %TASK_EXIT%
