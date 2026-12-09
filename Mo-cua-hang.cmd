@echo off
setlocal
cd /d "%~dp0"
title TH luxsury - Xem truoc website
echo.
echo  TH LUXSURY - MO CUA HANG
echo  Truy cap: http://localhost:3000
echo  Dat hang / thanh toan: nhan Zalo hoac SMS 0367730151
echo  Giu cua so nay mo trong khi dung website.
echo.
if exist "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" (
  set ELECTRON_RUN_AS_NODE=1
  "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" server/server.mjs
) else (
  where node >nul 2>nul
  if errorlevel 1 (
    echo Chua tim thay Node.js 24. Cai Node.js 24 hoac mo bang may co VS Code.
  ) else (
    node server/server.mjs
  )
)
echo.
pause
