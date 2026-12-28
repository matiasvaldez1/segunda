# segunda

App para encontrar con quién ir a una fecha indie en Buenos Aires. Es una prueba privada, sin servidor. Se va a lanzar primero como página web instalable (ver `../PLAN-SERVIDOR.md`); todavía no está publicada. **Las fechas son reales**, elegidas a mano de las agendas públicas de Niceto, Konex y Café Berlín. **Las personas, los contadores y los chats son simulados.** No tiene relación con las salas ni con quienes venden las entradas.

## Abrirla en el teléfono durante el desarrollo

1. Instalá **Expo Go** desde App Store o Google Play. El proyecto usa SDK 58, la versión de las tiendas.
2. Con la compu y el teléfono en la misma wifi:

   ```sh
   npm install
   npx expo start
   ```

3. Escaneá el QR: en Android desde Expo Go, en iPhone con la cámara.

**En iPhone**, Expo Go pide una cuenta gratuita de Expo, la misma en la app y en la compu (`npx expo login`). En Android no hace falta.

La compu tiene que quedar prendida, con `npx expo start` corriendo. Expo Go baja la app de ahí: si la cerrás lejos de casa, por ejemplo en la puerta de una sala, no vuelve a abrir.

Si no conecta (otra red, wifi de un bar, firewall):

```sh
npx expo start --tunnel
```

La primera vez ofrece instalar `@expo/ngrok`.

## Actualizar las fechas

La app no consulta las páginas: lleva una copia con el día en que se tomó. A los 7 días avisa que puede estar vieja.

1. `python agenda/extraer.py` baja las agendas a `agenda/muestras/`. Va despacio a propósito (10 segundos entre pedidos en Konex) y respeta el `robots.txt` de cada sitio. Con `python agenda/extraer.py niceto` baja una sola. De Café Berlín guarda el listado completo, abre las fichas elegidas y hasta 15 sin decidir; las descartadas no se abren.
2. `npm run agenda` arma `src/data/agenda.generated.ts` y muestra qué cambió, qué dejó de figurar en la fuente y qué está sin decidir.
3. Cada fecha sin decidir se suma en `agenda/seleccion.json`: a `incluir`, con nombre, artistas y géneros, o a `omitir`, con el motivo. Después, otra vez `npm run agenda`. Nada nuevo se publica solo.
   Mirá también la ficha de entradas. Si la edad mínima no está en el título, va en `edad`: Konex nunca la pone ahí. Si los artistas o la edad salen de la ficha, sumá `"ficha": true` y la app nombra las dos fuentes. En Café Berlín vale el día de la ficha, no el que aparece en la dirección web.
4. `npm run typecheck && npm test`.

Lo que deja de figurar en la fuente no se borra ni se da por cancelado: hay que mirarlo en la página. Para sacarlo, se quita de `incluir`. Una sala nueva necesita dirección y coordenadas verificadas, y una fuente que muestre que sigue abierta, en `src/data/venues.ts`; si no las tiene, el comando se detiene.

Las agendas de Niceto y Konex no informan precio ni entradas agotadas. En esas fechas la app dice en qué sitio ver el precio.

### Sumar fechas desde la app

Se piden nombre, lugar, día y hora. La imagen es opcional: sin ella va una portada propia, que ya se ve en el formulario y se puede cambiar con un toque. Si una de las bandas está en la agenda, usa la misma, o una de sus géneros si comparte la fecha; si no, es una general. Toda fecha enviada nace con quien la cargó buscando segunda. La lista trae 67 lugares de la Ciudad con dirección comprobada en diciembre de 2026, y lo que falte se marca en el mapa. La búsqueda tolera errores de tipeo y ofrece las salas parecidas. Si la fecha ya está, ofrece buscar segunda ahí. Lo enviado queda pendiente en ese teléfono: **no se comparte y nadie lo revisa** hasta que haya servidor. Mientras tanto se puede corregir o borrar desde la fecha. La aprobación se simula en Perfil → Condiciones de prueba.

Las salas pueden mudarse o cerrar: conviene repasar `src/data/venues.ts` cada tanto.

### Flyers

**Son solo para la prueba privada: tienen derechos de terceros y no hay permiso para publicarlos.** `npm run flyers`, después de `npm run agenda`, baja los que faltan a `assets/flyers`. Antes de compartir o publicar la app, `npm run flyers -- --quitar` los borra y quedan las portadas propias, que también se usan si falta un flyer.

### Portadas

Son 22 dibujos propios de música en vivo: guitarras, voz, batería, sintetizador, público. `node scripts/tapas.mjs` los dibuja en `assets/tapas`; los trazos están en `scripts/tapas/`. El nombre y los géneros de cada una están en `src/data/covers.ts`.

`npm run agenda` le da a cada fecha una portada de su género principal, el primero de `generos`; los demás desempatan. Evita repetir en fechas cercanas y conserva la que ya tenía si todavía corresponde. Para fijar una, sumá `"portada": "criolla"` a la fecha en `agenda/seleccion.json`.

En `agenda/seleccion.json`, `"flyer": true` indica que los artistas se leyeron del flyer, y `nota` avisa en la app lo que no coincide entre el flyer y la página.

## Comandos

| | |
| --- | --- |
| `npm start` | servidor para el teléfono |
| `npm run web` | versión de navegador, la que se va a lanzar |
| `npm run typecheck` | tipos, incluidas las rutas |
| `npm run lint` | reglas de código |
| `npm test` | pruebas de lógica y pantallas |
| `npm run e2e` | recorridos completos en Chrome |
| `npm run e2e:webkit` | los mismos recorridos en WebKit, el motor de Safari |
| `npm run agenda` | arma la agenda con lo descargado |
| `node scripts/logo.mjs` | dibuja los íconos de `assets` con el logo |
| `node scripts/iconos.mjs` | íconos de la web, a partir de `assets/icon.png` |

`npm run e2e` exporta la versión web a `dist-e2e`, la sirve en el puerto 8099 y la recorre en dos tamaños de pantalla con el reloj fijo en el 28 de diciembre de 2026. Las pruebas usan una agenda inventada (`src/data/agenda.fixture.ts`), que no entra en la app: no se rompen cuando pasan o cambian las fechas reales. Usa el Google Chrome instalado. Para usar otro navegador:

```sh
E2E_CHANNEL=msedge npm run e2e              # Git Bash, macOS o Linux
$env:E2E_CHANNEL='msedge'; npm run e2e      # PowerShell
```

En WebKit, la primera vez hay que bajar el navegador con `npx playwright install webkit`. Después, `npm run e2e:webkit`. En una compu ocupada conviene usar menos navegadores a la vez: `npm run e2e:webkit -- --workers=2`. **WebKit de Windows no es Safari de iPhone**: sirve para encontrar diferencias de motor, no para dar por probado un iPhone.

Para repetir una sola prueba sin volver a exportar: `npx playwright test -c e2e/playwright.config.ts -g "parte del nombre"`, o `node e2e/webkit.mjs -g "parte del nombre"` en WebKit. Si algo falla, la captura y la traza quedan en `test-results`. Para correr dos navegadores a la vez, a cada uno su puerto con `E2E_PORT` y su carpeta con `--output`.

Incluyen dos pestañas abiertas a la vez y abrir pantallas con la conexión cortada. Los recorridos corren en web: no cubren el mapa nativo, el selector de fecha, el teclado ni los gestos de la app nativa.

`e2e/instalar.spec.ts` y `e2e/version.spec.ts` prueban la ayuda para agregarla al inicio y el paso a una versión nueva. El iPhone, Android e Instagram se imitan con el nombre del navegador, y el aviso de instalar de Chrome es simulado: no instalan nada de verdad.

`e2e/teclado.spec.ts` prueba el teclado del teléfono en la web con un `visualViewport` simulado (`e2e/telefono.ts`): imita el espacio que ocupa, la página corrida, el zoom con los dedos y el giro. No abre un teclado real: hay que mirarlo en un iPhone y en un Android.

Para probar sin conexión, errores, rechazos o empezar de cero: Perfil → Condiciones de prueba.

El contrato entre pantallas, componentes y estado está en [docs/contrato.md](docs/contrato.md).
