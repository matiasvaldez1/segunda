import type { Page } from '@playwright/test';

import { App, expect, NOW, test } from './app';
import { attribution, RIVER, serveMap, TILES } from './mapa';

const surface = (page: Page) => page.getByTestId('venue-map-surface');
const TILE = /planet\/.*\.pbf$/;
const GAP = 'Faltan calles en esta parte del mapa.';
const pin = (page: Page) => page.getByTestId('venue-map-pin');

async function openMap(app: App) {
  await app.start();
  await app.open('/sumar/mapa?nombre=Sala%20Nueva');
}

/** Sin la revisión de consola: acá los pedidos fallan a propósito. */
async function quiet(page: Page) {
  await page.clock.install({ time: new Date(NOW) });
  await serveMap(page);
  return new App(page);
}

test('mapa: carga recién al abrir la pantalla y no pide ni manda la ubicación', async ({ app, page }) => {
  await page.addInitScript(() => {
    const asked = () => { (window as unknown as { located: boolean }).located = true; };
    navigator.geolocation.getCurrentPosition = asked;
    navigator.geolocation.watchPosition = () => { asked(); return 0; };
  });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const map = () => requests.filter((url) => /openfreemap|street-map|maplibre/.test(url));
  await app.start();
  await app.open('/sumar/lugar');
  await expect(app.field('Buscar lugar')).toBeVisible();
  expect(map()).toEqual([]);
  await app.button('No está en la lista').click();
  await surface(page).waitFor();
  await expect(app.text(attribution)).toBeVisible();
  const outside = requests.filter((url) => !/^(?:http:\/\/127\.0\.0\.1:|data:|blob:)/.test(url));
  expect(outside.length).toBeGreaterThan(0);
  for (const url of outside) expect(url).toMatch(/^https:\/\/tiles\.openfreemap\.org\/(?:planet|planet\/[^?]+\.pbf|fonts\/[^?]+\.pbf)$/);
  expect(await page.evaluate(() => (window as unknown as { located?: boolean }).located)).toBeUndefined();
});

test('mapa: el punto se marca, se corrige y los botones de zoom alcanzan 44 px', async ({ app, page }) => {
  await openMap(app);
  await app.id('venue-map-surface').click({ position: { x: 185, y: 345 } });
  await expect(pin(page)).toBeVisible();
  await app.settle();
  const first = (await pin(page).boundingBox())!;
  await app.id('venue-map-surface').click({ position: { x: 90, y: 90 } });
  await expect.poll(async () => (await pin(page).boundingBox())!.y).not.toBe(first.y);
  await expect(pin(page)).toHaveCount(1);
  for (const name of ['Acercar', 'Alejar']) {
    const { width, height } = (await app.button(name).boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await app.button(name).click();
  }
  await expect(app.field('Nombre del lugar')).toHaveValue('Sala Nueva');
});

test('mapa: arrastrar con un dedo mueve el mapa y no marca un punto', async ({ app, page }) => {
  await openMap(app);
  await surface(page).waitFor();
  const { x, y } = (await surface(page).boundingBox())!;
  await page.mouse.move(x + 200, y + 150);
  await page.mouse.down();
  await page.mouse.move(x + 120, y + 100, { steps: 6 });
  await page.mouse.up();
  await app.settle();
  await expect(pin(page)).toHaveCount(0);
});

test('mapa: con teclado, Enter marca el centro', async ({ app, page }) => {
  await openMap(app);
  await surface(page).waitFor();
  await surface(page).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await app.settle();
  await page.keyboard.press('Enter');
  await expect(pin(page)).toBeVisible();
  await expect(app.field('Nombre del lugar')).toHaveValue('Sala Nueva');
});

test('mapa: tocar una sala cercana la elige', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar/lugar');
  await app.id('venue-niceto').click();
  await app.open('/sumar/mapa?nombre=Sala%20Nueva');
  await app.id('venue-map-surface').click({ position: { x: 185, y: 345 } });
  await app.field('Nombre del lugar').fill('Niceto');
  await app.id('known-niceto').click();
  await expect(app.text('Elegiste Niceto Club.')).toBeVisible();
  await expect(pin(page)).toBeVisible();
  await app.button('Usar este lugar').click();
  await expect(app.id('venue')).toContainText('Niceto Club');
});

const failures: [string, (page: Page) => Promise<unknown>][] = [
  ['no carga el código del mapa', (page) => page.route('**/street-map-*.js', (route) => route.abort())],
  ['el servicio no contesta', (page) => page.route(TILES, (route) => route.abort())],
  ['no llega ningún mosaico', (page) => page.route(TILE, (route) => route.abort())],
];

for (const [name, fail] of failures) {
  test(`mapa: si ${name}, avisa, no deja marcar y se puede reintentar`, async ({ page }) => {
    const app = await quiet(page);
    await app.start();
    await fail(page);
    await app.open('/sumar/lugar');
    await app.button('No está en la lista').click();
    await expect(app.text('No pudimos mostrar el mapa')).toBeVisible();
    await expect(surface(page)).toHaveCount(0);
    await expect(app.button('Usar este lugar')).toHaveCount(0);
    await page.unrouteAll();
    await serveMap(page);
    await app.button('Reintentar').click();
    await expect(surface(page)).toBeVisible();
    await expect(app.button('Usar este lugar')).toBeVisible();
  });
}

test('mapa: si falla un solo mosaico al abrir, muestra el mapa, avisa y se puede reintentar', async ({ page }) => {
  const app = await quiet(page);
  await app.start();
  let lost = '';
  await page.route(TILE, (route) => {
    lost ||= route.request().url();
    return route.request().url() === lost ? route.abort() : route.fallback();
  });
  await app.open('/sumar/mapa?nombre=Sala%20Nueva');
  await expect(surface(page)).toBeVisible();
  await expect(app.text(GAP)).toBeVisible();
  await app.settle();
  await expect(app.text(GAP)).toBeVisible();
  await serveMap(page);
  await app.button('Reintentar').click();
  await expect(app.text('No pudimos mostrar el mapa')).toHaveCount(0);
  await expect(surface(page)).toBeVisible();
  await app.settle();
  await expect(app.text(GAP)).toHaveCount(0);
});

test('mapa: el aviso de calles que faltan sigue mientras falten y se va solo cuando ya se ven', async ({ page }) => {
  const app = await quiet(page);
  await openMap(app);
  await surface(page).waitFor();
  await page.route(TILE, (route) => route.abort());
  for (let i = 0; i < 3; i++) await app.button('Acercar').click();
  await expect(app.text(GAP)).toBeVisible();
  await surface(page).focus();
  await page.keyboard.press('ArrowDown');
  await app.settle();
  await expect(app.text(GAP)).toBeVisible();
  await serveMap(page);
  for (let i = 0; i < 2; i++) await app.button('Acercar').click();
  await expect(app.text(GAP)).toHaveCount(0);
  await expect(surface(page)).toBeVisible();
});

test('mapa: reintentar muy de cerca, donde no entra ninguna calle, recupera el mapa', async ({ page }) => {
  const app = await quiet(page);
  await openMap(app);
  await surface(page).waitFor();
  for (let i = 0; i < 8; i++) await app.button('Acercar').click();
  // El centro de la Ciudad cae al lado de una avenida del mosaico de prueba.
  await app.settle();
  await surface(page).focus();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await app.settle();
  }
  await page.route(TILE, (route) => route.abort());
  await app.button('Acercar').click();
  await app.settle();
  await expect(app.text(GAP)).toBeVisible();
  await serveMap(page);
  await app.button('Reintentar').click();
  await expect(app.text('No pudimos mostrar el mapa')).toHaveCount(0);
  await expect(surface(page)).toBeVisible();
  await app.settle();
  await expect(app.text(GAP)).toHaveCount(0);
  await expect(app.text('No pudimos mostrar el mapa')).toHaveCount(0);
});

test('mapa: sin WebGL ofrece volver a la lista', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  const app = await quiet(page);
  await app.start();
  await app.open('/sumar/lugar');
  await app.button('No está en la lista').click();
  await expect(app.text('Este navegador no puede dibujarlo.')).toBeVisible();
  await expect(app.button('Reintentar')).toHaveCount(0);
  await app.button('Volver a la lista').click();
  await expect(app.id('venue-niceto')).toBeVisible();
});

test('mapa: si se corta con el mapa abierto, avisa y al volver la conexión se completa', async ({ page }) => {
  const app = await quiet(page);
  await openMap(app);
  await surface(page).waitFor();
  await page.route(TILE, (route) => route.abort());
  for (let i = 0; i < 3; i++) await app.button('Acercar').click();
  await expect(app.text(GAP)).toBeVisible();
  await serveMap(page);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(app.text(GAP)).toHaveCount(0);
  await expect(surface(page)).toBeVisible();
});

test('mapa: si se corta mirando el río, al volver la conexión se recupera', async ({ page }) => {
  const app = await quiet(page);
  await openMap(app);
  await surface(page).waitFor();
  await page.route(TILE, (route) => route.abort());
  for (let i = 0; i < 3; i++) await app.button('Acercar').click();
  // El corte dura hasta que termina de acercarse: si vuelve antes, el mapa se recupera solo y no hay qué reintentar.
  await app.settle();
  await expect(app.text(GAP)).toBeVisible();
  await page.route(TILE, (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' }, contentType: 'application/x-protobuf', path: RIVER,
  }));
  await app.button('Reintentar').click();
  await expect(app.text('No pudimos mostrar el mapa')).toHaveCount(0);
  await expect(surface(page)).toBeVisible();
  await app.settle();
  await expect(app.text(GAP)).toHaveCount(0);
  await expect(app.text('No pudimos mostrar el mapa')).toHaveCount(0);
});

test('mapa: tocar fuera de la Ciudad avisa y no acerca', async ({ app, page }) => {
  await openMap(app);
  const { width } = page.viewportSize()!;
  const at = { x: width - 40, y: 60 };
  await app.id('venue-map-surface').click({ position: at });
  await expect(app.text('Por ahora solo hay fechas en CABA.')).toBeVisible();
  await app.settle();
  const map = (await surface(page).boundingBox())!;
  const mark = (await pin(page).boundingBox())!;
  // Si se hubiera acercado, el punto estaría en el centro.
  expect(Math.abs(mark.x + mark.width / 2 - map.x - at.x)).toBeLessThan(3);
  expect(Math.abs(mark.y + mark.height - map.y - at.y)).toBeLessThan(3);
});

test('mapa: con el servicio caído y un punto afuera, ofrece volver a la lista', async ({ page }) => {
  const app = await quiet(page);
  await openMap(app);
  await app.id('venue-map-surface').click({ position: { x: page.viewportSize()!.width - 40, y: 60 } });
  await expect(app.text('Por ahora solo hay fechas en CABA.')).toBeVisible();
  await page.route(TILE, (route) => route.abort());
  for (let i = 0; i < 3; i++) await app.button('Acercar').click();
  await page.route(TILES, (route) => route.abort());
  await app.button('Reintentar').click();
  await expect(app.text('No pudimos mostrar el mapa')).toBeVisible();
  await expect(app.button('Volver a la lista')).toBeVisible();
});

test('mapa: si las letras no llegan, igual muestra las calles', async ({ page }) => {
  const app = await quiet(page);
  await app.start();
  await page.route(/openfreemap\.org\/fonts/, () => {});
  await app.open('/sumar/mapa?nombre=Sala%20Nueva');
  await expect(surface(page)).toBeVisible({ timeout: 15_000 });
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('mapa: tocar un grupo de salas lo abre, sin marcar un punto', async ({ app, page }) => {
  await openMap(app);
  await surface(page).waitFor();
  const { width, height } = (await surface(page).boundingBox())!;
  // En la vista general, el grupo de Palermo y Villa Crespo queda un poco arriba del centro.
  await app.id('venue-map-surface').click({ position: { x: width * 0.475, y: height / 2 - width * 0.18 } });
  await app.settle();
  await expect(pin(page)).toHaveCount(0);
  await expect(app.text(/^Tocá el mapa donde queda/)).toBeVisible();
});

test('mapa: sin punto usa casi toda la pantalla; al marcar se achica y entran los campos', async ({ app, page }) => {
  await app.start();
  await page.setViewportSize({ width: 390, height: 664 });
  await app.open('/sumar/mapa');
  await surface(page).waitFor();
  const map = page.getByTestId('venue-map');
  const use = app.id('use-place');
  const hint = app.text(/^Tocá el mapa donde queda/);
  const before = (await map.boundingBox())!;
  expect(before.height).toBeGreaterThan(664 * 0.6);
  await expect(hint).toBeInViewport({ ratio: 1 });
  const text = (await hint.boundingBox())!;
  expect((await use.boundingBox())!.y - text.y - text.height).toBeLessThan(40);
  await expect(use).toBeDisabled();

  await app.id('venue-map-surface').click({ position: { x: 195, y: 288 } });
  await expect(use).toBeEnabled();
  await app.settle();
  const after = (await map.boundingBox())!;
  expect(after.height).toBeLessThan(before.height);
  const footer = (await use.boundingBox())!;
  for (const name of ['Nombre del lugar', 'Dirección']) {
    const field = (await app.field(name).boundingBox())!;
    expect(field.y).toBeGreaterThan(after.y + after.height);
    expect(field.y + field.height).toBeLessThan(footer.y);
  }
  await use.click();
  await expect(app.text('Escribí el nombre del lugar.')).toBeVisible();
});

test('mapa: un punto marcado abajo de todo sigue a la vista cuando el mapa se achica', async ({ app, page }) => {
  await openMap(app);
  await surface(page).waitFor();
  for (let i = 0; i < 6; i++) {
    await app.button('Acercar').click();
    await app.settle();
  }
  const map = page.getByTestId('venue-map');
  const before = (await map.boundingBox())!;
  await app.id('venue-map-surface').click({ position: { x: 185, y: before.height - 60 } });
  await expect(pin(page)).toBeVisible();
  await expect.poll(async () => {
    const box = (await map.boundingBox())!;
    const mark = (await pin(page).boundingBox())!;
    return box.height < before.height && mark.y >= box.y && mark.y + mark.height <= box.y + box.height - 20;
  }).toBe(true);
});

test('mapa: los créditos tienen su propia franja y los botones no los tapan', async ({ app, page }) => {
  await app.start();
  for (const size of [{ width: 390, height: 664 }, { width: 195, height: 332 }]) {
    await page.setViewportSize(size);
    await app.open('/sumar/mapa');
    await surface(page).waitFor();
    const map = (await page.getByTestId('venue-map').boundingBox())!;
    const credits = page.locator('.maplibregl-ctrl-attrib');
    await expect(credits).toHaveText(attribution);
    await expect(credits).toHaveCSS('background-color', 'rgb(16, 17, 16)');
    const strip = (await credits.boundingBox())!;
    expect(strip.width).toBeCloseTo(map.width, 0);
    expect(strip.y + strip.height).toBeLessThanOrEqual(map.y + map.height + 0.5);
    const less = (await app.button('Alejar').boundingBox())!;
    expect(less.y + less.height).toBeLessThanOrEqual(strip.y);
  }
});

test('mapa: con zoom de 200%, los botones no tapan Reintentar cuando faltan calles', async ({ page }) => {
  const app = await quiet(page);
  await app.start();
  let lost = '';
  await page.route(TILE, (route) => {
    lost ||= route.request().url();
    return route.request().url() === lost ? route.abort() : route.fallback();
  });
  await page.setViewportSize({ width: 195, height: 332 });
  await app.open('/sumar/mapa');
  await expect(app.text(GAP)).toBeVisible();
  const retry = (await app.button('Reintentar').boundingBox())!;
  const more = (await app.button('Acercar').boundingBox())!;
  expect(more.y).toBeGreaterThanOrEqual(retry.y + retry.height);
});
