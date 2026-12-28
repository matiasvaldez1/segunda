@echo off
chcp 65001 >nul
title segunda.
pushd "%~dp0"
if not exist "index.html" goto extraer
if not exist "iniciar.ps1" goto extraer
where powershell >nul 2>nul || goto powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "iniciar.ps1" %*
if errorlevel 1 goto error
popd
exit /b 0

:extraer
echo.
echo  Faltan archivos. Seguramente abriste Iniciar.cmd adentro del ZIP.
echo  Clic derecho en el ZIP, "Extraer todo", y abrí Iniciar.cmd desde la carpeta que se crea.
goto fin

:powershell
echo.
echo  Falta Windows PowerShell, que viene con Windows 10 y 11.
echo  Mientras tanto, usá la demo: https://matiasvaldez1.github.io/segunda/
goto fin

:error
echo.
echo  No se pudo abrir. Mientras tanto, usá la demo: https://matiasvaldez1.github.io/segunda/

:fin
echo.
pause
popd
exit /b 1
