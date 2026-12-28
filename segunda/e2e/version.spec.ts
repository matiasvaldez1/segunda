import type { Page } from '@playwright/test';
import { App, expect, NOW, test } from './app';
import { serveMap } from './mapa';

const ENTRY = /entry-[0-9a-f]+\.js/;
const OLD = 'entry-00000000000000000000000000000000.js';

/** Abre la app como si fuera una versión vieja: mismo código, otro nombre. `publish` pone la nueva en línea. */
async function serveOld(page: Page, { cached = false } = {}) {
  const state = { published: false, loads: 0, offline: false };
  let entry = '';
  await page.route(`**/${OLD}`, async (route) => {
    await route.fulfill({ response: await route.fetch({ url: route.request().url().replace(OLD, entry) }) });
  });
  await page.route((url) => !/\.\w+$/.test(url.pathname), async (route) => {
    const isPage = route.request().resourceType() === 'document';
    if (isPage) state.loads += 1;
    if (state.offline) return route.abort('internetdisconnected');
    const response = await route.fetch();
    const html = await response.text();
    entry = ENTRY.exec(html)![0];
    const old = !state.published || (isPage && cached);
    await route.fulfill({ response, body: old ? html.replace(ENTRY, OLD) : html });
  });
  return state;
}

async function comeBack(page: Page) {
  await page.evaluate(() => {
    for (const value of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
}

/** Llega a la revisión de cada 15 minutos. De a poco, porque el reloj simulado también vence los pedidos. */
async function untilNotice(app: App) {
  await app.wait(14 * 60_000);
  await expect.poll(async () => {
    await app.wait(4000);
    return app.page.getByTestId('update-banner').count();
  }, { intervals: [300], timeout: 20_000 }).toBeGreaterThan(0);
}

const isNew = (page: Page) => expect.poll(() => page.locator('script[src*="entry-"]').getAttribute('src').catch(() => OLD)).not.toContain(OLD);

test('al volver a la app, si no se tocó nada, se actualiza sola', async ({ app, page }) => {
  const server = await serveOld(page);
  await app.start();
  await app.tab(/Perfil/).click();
  await app.wait(61_000);
  server.published = true;
  await comeBack(page);
  await isNew(page);
  await expect(app.text('vinilo rayado')).toBeVisible();
  await expect(page.getByTestId('update-banner')).toHaveCount(0);
});

test('con la app en uso avisa, y al actualizar no se pierde el borrador', async ({ app, page }) => {
  const server = await serveOld(page);
  await app.start();
  await app.open('/sumar');
  await app.field('Nombre de la fecha').fill('Ciclo de los jueves');
  server.published = true;
  await untilNotice(app);
  await expect(app.id('update-banner')).toContainText('Hay una versión nueva.');
  const before = server.loads;
  await app.button('Actualizar').click();
  await isNew(page);
  expect(server.loads).toBe(before + 1);
  await expect(app.field('Nombre de la fecha')).toHaveValue('Ciclo de los jueves');
});

test('un mensaje sin enviar sigue en el campo después de actualizar', async ({ app, page }) => {
  const server = await serveOld(page);
  await app.start();
  await app.openChat();
  await app.id('composer').fill('Llego tipo ocho');
  server.published = true;
  await untilNotice(app);
  await app.button('Actualizar').click();
  await isNew(page);
  await expect(app.id('composer')).toHaveValue('Llego tipo ocho');
});

test('con cambios sin guardar no ofrece recargar', async ({ app, page }) => {
  const server = await serveOld(page);
  await app.start();
  await app.tab(/Perfil/).click();
  await app.button('Editar').click();
  await app.field('Alias').fill('otro alias');
  server.published = true;
  await app.wait(61_000);
  await comeBack(page);
  await expect(app.id('update-banner')).toContainText('Terminá lo que estás haciendo');
  await expect(page.getByRole('button', { name: 'Actualizar' })).toHaveCount(0);
  await expect(app.field('Alias')).toHaveValue('otro alias');
  await app.button(/^Guardar/).click();
  await expect(app.button('Actualizar')).toBeVisible();
});

test('si al recargar sigue la vieja, avisa y no entra en un ciclo', async ({ app, page }) => {
  const server = await serveOld(page, { cached: true });
  server.published = true;
  await page.goto('/');
  await expect(app.id('update-banner')).toContainText('No se pudo actualizar.');
  expect(server.loads).toBe(2);
  await app.wait(16 * 60_000);
  await comeBack(page);
  await expect(app.id('update-banner')).toBeVisible();
  expect(server.loads).toBe(2);
});

test('sin señal no recarga: ni sola al volver ni con el botón, que lo dice', async ({ page }) => {
  // Sin la revisión de la consola: ahí el navegador anota cada pedido que falla.
  const app = new App(page);
  await page.clock.install({ time: new Date(NOW) });
  await serveMap(page);
  const server = await serveOld(page);
  await app.start();
  await app.tab(/Perfil/).click();
  server.published = true;
  await untilNotice(app);
  const failed: string[] = [];
  page.on('requestfailed', (request) => failed.push(request.url()));
  server.offline = true;
  const before = server.loads;
  await app.wait(61_000);
  await comeBack(page);
  await expect.poll(() => failed.length).toBeGreaterThan(0);
  await app.button('Actualizar').click();
  await expect(app.id('update-banner')).toContainText('No pudimos conectarnos.');
  expect(server.loads).toBe(before);
  await expect(app.text('vinilo rayado')).toBeVisible();
  server.offline = false;
  await app.button('Reintentar').click();
  await isNew(page);
  expect(server.loads).toBe(before + 1);
});

const savedText = (page: Page) => page.evaluate(() => localStorage.getItem('segunda:state'));

test('la recarga sola no tapa el aviso de datos dañados', async ({ app, page }) => {
  const server = await serveOld(page, { cached: true });
  server.published = true;
  await page.addInitScript(() => {
    if (sessionStorage.getItem('dañado')) return;
    sessionStorage.setItem('dañado', '1');
    localStorage.setItem('segunda:state', '{roto');
  });
  await page.goto('/');
  await expect(app.id('update-banner')).toContainText('Hay una versión nueva.');
  await app.wait(61_000);
  await comeBack(page);
  await expect(app.text('Tus datos guardados estaban dañados')).toBeVisible();
  expect(server.loads).toBe(1);
  await app.button('Entendido').click();
  await expect(app.text('Encontrá con quién ir')).toBeVisible();
});

test('lo guardado por una versión más nueva no se toca y se ofrece actualizar', async ({ app, page }) => {
  const saved = JSON.stringify({ version: 99, state: { algo: 'nuevo' } });
  await page.addInitScript((text) => localStorage.setItem('segunda:state', text), saved);
  await page.goto('/');
  await expect(app.text('Necesitás la versión nueva')).toBeVisible();
  await app.button('Actualizar').click();
  await expect(app.text(/Todavía no nos llega esa versión/)).toBeVisible();
  await app.wait(2000);
  expect(await savedText(page)).toBe(saved);
  expect(await page.evaluate(() => localStorage.getItem('segunda:state:corrupt'))).toBeNull();
});

const drafts = (page: Page) => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('segunda:mensaje:')));

test('borrar todo desde otra pestaña borra el mensaje sin enviar', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('Llego tipo ocho');
  expect(await drafts(page)).toHaveLength(1);
  await app.wait(1000);
  const tab = await page.context().newPage();
  await tab.clock.install({ time: new Date(NOW) });
  await tab.goto('/prueba');
  const other = new App(tab);
  await other.button('Empezar de cero').click();
  await other.id('confirm-accept').click();
  await expect(other.text('Encontrá con quién ir')).toBeVisible();
  await expect.poll(() => drafts(page)).toEqual([]);
});

test('salir del plan borra el mensaje sin enviar', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('Llego tipo ocho');
  await app.button('Opciones del chat').click();
  await app.button('Salir del plan').click();
  await app.id('confirm-accept').click();
  await expect.poll(() => drafts(page)).toEqual([]);
});
