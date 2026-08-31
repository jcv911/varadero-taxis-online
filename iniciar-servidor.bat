@echo off
title Varadero Taxis - Servidor
cd /d "%~dp0"

set "USANODE=Node instalado en esta PC"
if exist "%~dp0portable\node\npm.cmd" (
  set "PATH=%~dp0portable\node;%PATH%"
  set "USANODE=Node de la memoria USB - no requiere instalacion"
)

echo ============================================
echo   Varadero Taxis Online - Servidor
echo ============================================
echo.
echo Motor: %USANODE%
for /f "delims=" %%v in ('node --version') do echo Version Node: %%v
echo.
echo Demo:
echo   Landing:      http://localhost:8080/
echo   Admin:        http://localhost:8080/gestion   (PIN: 246810)
echo   Seguimiento:  http://localhost:8080/seguimiento?codigo=VRD-XXX
echo.
echo Se abrira el navegador en unos segundos. Presiona Ctrl+C para detener.
echo.

if not exist node_modules (
  echo Instalando dependencias por primera vez... espera unos minutos.
  call npm install
)

start /b "" powershell -NoProfile -Command "Start-Sleep 3; Start-Process 'http://localhost:8080/'"
call npm run dev

pause
