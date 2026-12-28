@echo off
chcp 65001 >nul
title segunda. (código)
pushd "%~dp0"
if not exist "segunda\package.json" goto extraer
where node >nul 2>nul || goto node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>=26||(a===22&&b>=13)||(a===24&&b>=3)?0:1)" || goto version
where npm >nul 2>nul || goto node
cd segunda
if exist "node_modules\.package-lock.json" goto abrir
echo.
echo  Primera vez: se bajan las dependencias. Necesita internet y puede tardar varios minutos.
echo.
call npm ci --no-audit --no-fund || goto dependencias

:abrir
echo.
echo  Se abre sola en el navegador. La primera carga tarda. Para terminar, cerrá esta ventana.
echo.
call npx expo start --web
if errorlevel 1 goto error
popd
exit /b 0

:extraer
echo.
echo  Faltan archivos. Seguramente abriste Iniciar.cmd adentro del ZIP.
echo  Clic derecho en el ZIP, "Extraer todo", y abrí Iniciar.cmd desde la carpeta que se crea.
goto fin

:node
echo.
echo  Falta instalar Node.js. Bajalo de https://nodejs.org (versión LTS), instalalo y volvé a abrir Iniciar.cmd.
goto fin

:version
echo.
echo  Esta versión de Node.js no sirve. Instalá la LTS desde https://nodejs.org y volvé a abrir Iniciar.cmd.
goto fin

:dependencias
echo.
echo  No se pudieron bajar las dependencias. Revisá la conexión y volvé a abrir Iniciar.cmd.
goto fin

:error
echo.
echo  No se pudo abrir. El motivo está más arriba.

:fin
echo.
pause
popd
exit /b 1
