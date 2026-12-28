import type { Page } from '@playwright/test';

export const TILES = 'https://tiles.openfreemap.org/**';

// Una cuadrícula de avenidas en el formato del servicio real. La ruta sale de la carpeta del proyecto.
const GRID = 'e2e/mosaico.pbf';
/** Un mosaico que es todo agua, como los del medio del río. */
export const RIVER = 'e2e/rio.pbf';
const headers = { 'access-control-allow-origin': '*' };
export const attribution = 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap';

/** Los recorridos no dependen de internet: el servicio del mapa se contesta acá. Para volver a este servicio después de un corte, llamarla de nuevo sin `unrouteAll`: en el medio saldría a internet. */
export async function serveMap(page: Page) {
  await page.route(TILES, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/planet') {
      return route.fulfill({
        headers,
        json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/prueba/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14, attribution },
      });
    }
    const contentType = 'application/x-protobuf';
    return route.fulfill(pathname.startsWith('/fonts/') ? { headers, contentType, body: '' } : { headers, contentType, path: GRID });
  });
}
