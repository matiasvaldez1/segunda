import type { Page } from '@playwright/test';

import { App, expect, GIG, NOW, test } from './app';

test('si se corta la conexión con la app abierta, las pantallas que faltaban abren igual', async ({ app, page }) => {
  await app.start();
  const asked: string[] = [];
  await page.route('**/*.js', (route) => {
    asked.push(route.request().url());
    return route.abort();
  });
  await app.tab(/Chats/).click();
  await expect(app.text('No tenés chats abiertos')).toBeVisible();
  await app.tab(/Mis planes/).click();
  await expect(app.text(/Todavía no tenés planes/)).toBeVisible();
  await app.tab(/Perfil/).click();
  await app.button('Seguridad').click();
  await expect(app.text('Antes de ir')).toBeVisible();
  await app.wait(1000);
  await app.button('Volver').click();
  await app.tab(/Fechas/).click();
  await app.id(`gig-${GIG}`).click();
  await app.button('Reportar esta fecha').click();
  await expect(app.button('Guardar reporte')).toBeVisible();
  expect(asked).toEqual([]);
});

test('las imágenes que no cargaron aparecen al volver la conexión', async ({ page }) => {
  const images = /\.(?:png|jpe?g|webp)/;
  const app = new App(page);
  await page.clock.install({ time: new Date(NOW) });
  await page.route(images, (route) => route.abort());
  await app.start();
  const loaded = () => page.locator(`[data-testid="gig-${GIG}"] img`).evaluateAll((all) =>
    all.length > 0 && all.every((img) => (img as HTMLImageElement).naturalWidth > 0));
  await app.id(`gig-${GIG}`).scrollIntoViewIfNeeded();
  await app.wait(1000);
  expect(await loaded()).toBe(false);
  await page.unroute(images);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(loaded).toBe(true);
});

/** Sin la revisión de consola: con internet cortado, el navegador anota cada imagen que no llega. */
async function openApp(page: Page): Promise<App> {
  await page.clock.install({ time: new Date(NOW) });
  const app = new App(page);
  await app.start();
  return app;
}

test('si el teléfono se queda sin internet, el chat avisa y el mensaje se reintenta al volver', async ({ page, context }) => {
  const app = await openApp(page);
  await app.openChat();
  await context.setOffline(true);
  await expect(app.text(/Mostramos lo último guardado/)).toBeVisible();
  await app.send('Estoy en la puerta');
  await expect(app.text(/Sin enviar\. Vas a poder reintentar/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
  await app.wait(1000);
  const saved = await app.saved();
  expect(saved.network).toBe('normal');
  expect(saved.chats[0].messages.at(-1)).toMatchObject({ text: 'Estoy en la puerta', status: 'pending' });

  await context.setOffline(false);
  await expect(app.text(/Mostramos lo último guardado/)).toBeHidden();
  await app.button('Reintentar').click();
  await expect(app.text('No se envió.')).toBeHidden();
  await app.wait(1000);
  expect((await app.saved()).chats[0].messages.filter((m: { status: string }) => m.status === 'pending')).toEqual([]);
});

test('sin internet no se busca segunda y el reporte espera hasta que vuelve', async ({ page, context }) => {
  const app = await openApp(page);
  await app.id(`gig-${GIG}`).click();
  await expect(app.id('search-summary')).toContainText('Vas a buscar');
  await context.setOffline(true);
  await expect(app.id('search-summary')).toContainText('Sin conexión.');
  await app.button('Busco segunda').click();
  await expect(app.text(/Sin conexión\. Probá/)).toBeVisible();
  await app.wait(10_000);

  await app.button('Reportar esta fecha').click();
  await app.radio('Otro motivo').click();
  await app.button('Guardar reporte').click();
  await expect(app.text(/Está pendiente porque no hay conexión/)).toBeVisible();
  await app.wait(1000);
  expect(await app.saved()).toMatchObject({ plans: [], reports: [{ status: 'queued' }] });

  await context.setOffline(false);
  await expect(app.text(/Está pendiente porque no hay conexión/)).toBeHidden();
  await app.wait(1000);
  expect((await app.saved()).reports).toMatchObject([{ status: 'recorded' }]);
});

test('abrir sin internet avisa y no cambia lo elegido en Condiciones de prueba', async ({ app, page }) => {
  await app.start();
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { get: () => false }));
  await app.open('/prueba');
  await expect(app.text(/Mostramos lo último guardado/)).toBeVisible();
  await expect(app.radio('Normal')).toBeChecked();
  await expect(app.radio(/^Sin conexión/)).not.toBeChecked();
});
