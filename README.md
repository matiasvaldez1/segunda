# segunda. (código fuente)

**Demo: https://matiasvaldez1.github.io/segunda/**

¿Solo querés usarla en otra compu? Bajá la [versión lista](https://github.com/matiasvaldez1/segunda/archive/refs/heads/main.zip), extraé el ZIP y abrí `Iniciar.cmd` en Windows o `Iniciar.command` en Mac. No hace falta instalar nada.

## Correr el código en otra compu

1. Instalá [Node.js](https://nodejs.org), versión LTS.
2. Bajá el [ZIP del código](https://github.com/matiasvaldez1/segunda/archive/refs/heads/codigo.zip) y extraelo. En Windows conviene una carpeta corta, como `C:\segunda`.
3. Doble clic en `Iniciar.cmd` (Windows) o `Iniciar.command` (Mac). La primera vez baja las dependencias y tarda varios minutos. Si falta algo, la ventana lo dice.

- **La Mac no la deja abrir:** es porque se bajó de internet. Tocá **Listo**, andá a **Ajustes del Sistema → Privacidad y seguridad**, bajá hasta el aviso sobre `Iniciar.command` y tocá **Abrir igualmente**.

## Qué hay

La app está en `segunda/`. Cómo se prueba y se publica está en [segunda/README.md](segunda/README.md), y cómo funciona, en [segunda/docs/contrato.md](segunda/docs/contrato.md).

Este repositorio es público, así que no están los flyers de las fechas, que son de terceros, ni la carpeta `agenda` con los datos tomados de las salas. La app usa portadas propias y ya trae las fechas cargadas. Sin esa carpeta no andan `npm run agenda` ni `npm run flyers`. Publicar la demo se sigue haciendo desde la PC de siempre.
