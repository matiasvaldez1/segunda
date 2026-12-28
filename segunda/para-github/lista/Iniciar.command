#!/bin/bash
cd "$(dirname "$0")" || exit 1

fin() {
  printf '\n  %s\n\n' "$1"
  read -r -p "  Apretá Enter para cerrar. "
  exit 1
}

[ -f index.html ] && [ -f iniciar.pl ] || fin "Faltan archivos. Extraé el ZIP completo y abrí Iniciar.command desde esa carpeta."
perl -MIO::Socket::INET -e 1 2>/dev/null || fin "Falta Perl, que suele venir con macOS. Mientras tanto, usá la demo: https://matiasvaldez1.github.io/segunda/"
perl iniciar.pl "$@" || fin "No se pudo abrir. Mientras tanto, usá la demo: https://matiasvaldez1.github.io/segunda/"
