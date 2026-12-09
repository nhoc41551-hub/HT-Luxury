@echo off
setlocal
cd /d "%~dp0"
title TH luxsury - Ket noi Gmail
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\configure-gmail.ps1"
echo.
pause
