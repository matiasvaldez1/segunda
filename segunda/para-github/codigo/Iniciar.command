#!/bin/bash
cd "$(dirname "$0")" || exit 1

fin() {
  printf '\n  %s\n\n' "$1"
  read -r -p "  Apretá Enter para cerrar. "
  exit 1
}

[ -f segunda/package.json ] || fin "Faltan archivos. Extraé el ZIP completo y abrí Iniciar.command desde esa carpeta."
command -v node >/dev/null && command -v npm >/dev/null || fin "Falta instalar Node.js. Bajalo de https://nodejs.org (versión LTS), instalalo y volvé a abrir Iniciar.command."
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>=26||(a===22&&b>=13)||(a===24&&b>=3)?0:1)" \
  || fin "Esta versión de Node.js no sirve. Instalá la LTS desde https://nodejs.org y volvé a abrir Iniciar.command."
cd segunda || exit 1
if [ ! -f node_modules/.package-lock.json ]; then
  printf '\n  Primera vez: se bajan las dependencias. Necesita internet y puede tardar varios minutos.\n\n'
  npm ci --no-audit --no-fund || fin "No se pudieron bajar las dependencias. Revisá la conexión y volvé a abrir Iniciar.command."
fi
printf '\n  Se abre sola en el navegador. La primera carga tarda. Para terminar, cerrá esta ventana.\n\n'
npx expo start --web || fin "No se pudo abrir. El motivo está más arriba."
