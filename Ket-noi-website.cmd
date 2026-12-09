@echo off
setlocal
cd /d "%~dp0"
title TH luxsury - Ket noi web ban hang voi may chu
echo.
echo  TH LUXSURY - KET NOI WEB VA MAY CHU
echo  Luu y: URL backend phai la may chu Node/HTTPS that, khong phai GitHub Pages.
echo.
set /p API_URL=Nhap URL backend (vi du https://api.example.com):
if "%API_URL%"=="" (
  echo Chua nhap URL backend. Da huy.
  pause
  exit /b 1
)
set /p FRONTEND_ORIGIN=Nhap origin frontend (mac dinh https://nhoc41551-hub.github.io):
if "%FRONTEND_ORIGIN%"=="" set "FRONTEND_ORIGIN=https://nhoc41551-hub.github.io"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$files=@('js/store-config.js','public-site/js/store-config.js'); foreach($f in $files){$p=Join-Path (Get-Location) $f; $s=[IO.File]::ReadAllText($p); $s=[regex]::Replace($s,'apiBaseUrl:\s*''[^'']*''','apiBaseUrl: '''+$env:API_URL+''''); [IO.File]::WriteAllText($p,$s,(New-Object Text.UTF8Encoding($false)))}; $envFile=Join-Path (Get-Location) '.env'; if(!(Test-Path $envFile)){Copy-Item '.env.example' $envFile}; $e=[IO.File]::ReadAllText($envFile); if($e -match '(?m)^ALLOWED_ORIGINS='){ $e=[regex]::Replace($e,'(?m)^ALLOWED_ORIGINS=.*$','ALLOWED_ORIGINS='+$env:FRONTEND_ORIGIN) } else {$e += [Environment]::NewLine+'ALLOWED_ORIGINS='+$env:FRONTEND_ORIGIN+[Environment]::NewLine}; [IO.File]::WriteAllText($envFile,$e,(New-Object Text.UTF8Encoding($false)))"
if errorlevel 1 (
  echo Khong the ghi cau hinh. Da huy.
  pause
  exit /b 1
)

echo.
echo Da cap nhat apiBaseUrl cho frontend va ALLOWED_ORIGINS cho backend.
echo Hay day thu muc public-site len GitHub Pages sau khi kiem tra thay doi.
echo Dang mo may chu tai http://localhost:3000 ...
call "%~dp0Mo-cua-hang.cmd"
