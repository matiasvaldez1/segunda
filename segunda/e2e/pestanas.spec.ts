import type { Page } from '@playwright/test';
import { App, expect, GIG, NOW, test } from './app';

async function secondTab(page: Page, path: string): Promise<App> {
  const other = await page.context().newPage();
  await other.clock.install({ time: new Date(NOW) });
  await other.goto(path);
  return new App(other);
}

test('con dos pestañas, un bloqueo y un reporte sobreviven a lo que guarda la otra', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.wait(1000);
  const chat = new URL(page.url()).pathname;
  const other = await secondTab(page, `/fecha/${GIG}`);
  await expect(other.button('Guardar fecha')).toBeVisible();

  await app.send('Llego tarde');
  await app.button('Opciones del chat').click();
  await app.button(/Reportar o bloquear$/).first().click();
  await app.button(/^Bloquear/).click();
  await app.id('confirm-accept').click();
  await app.id('confirm-accept').click();
  await app.radio('Acoso o insistencia').click();
  await app.button('Guardar reporte').click();
  await expect(app.text('Reporte guardado')).toBeVisible();
  const { blockedIds } = await app.saved();
  expect(blockedIds).toHaveLength(1);
  await page.close();

  await other.button('Guardar fecha').click();
  await other.wait(1000);
  const saved = await other.saved();
  expect(saved).toMatchObject({ blockedIds, savedGigIds: [GIG], reports: [{ category: 'acoso' }] });
  await other.open(chat);
  await expect(other.text('Llego tarde')).toBeVisible();
});

test('empezar de cero en una pestaña también vale para la otra', async ({ app, page }) => {
  await app.start();
  await app.wait(1000);
  const other = await secondTab(page, '/perfil');
  await expect(other.text('vinilo rayado')).toBeVisible();
  await app.open('/prueba');
  await app.button('Empezar de cero').click();
  await app.id('confirm-accept').click();
  await expect(other.text('Encontrá con quién ir')).toBeVisible();
  await other.wait(1000);
  await other.page.close();
  expect((await app.saved()).profile).toBeNull();
});

test('si se empieza de cero con la pregunta de bloqueo abierta en otra pestaña, no bloquea a nadie', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.wait(1000);
  await app.button('Opciones del chat').click();
  await app.button(/Reportar o bloquear$/).first().click();
  await app.button(/^Bloquear/).click();
  await expect(app.id('confirm-accept')).toBeVisible();
  const other = await secondTab(page, '/prueba');
  await other.button('Empezar de cero').click();
  await other.id('confirm-accept').click();
  await expect(other.text('Encontrá con quién ir')).toBeVisible();
  await app.id('confirm-accept').click();
  await app.wait(1000);
  await expect(app.id('confirm-accept')).toHaveCount(0);
  expect(await app.saved()).toMatchObject({ profile: null, blockedIds: [] });
});

test('si la pestaña del chat se recarga después de un bloqueo hecho en otra, no vuelve lo que estaba sin enviar', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('No me caés bien');
  await app.wait(1000);
  const chat = new URL(page.url()).pathname;
  await page.goto('about:blank');

  const other = await secondTab(page, chat);
  await other.button('Opciones del chat').click();
  await other.button(/Reportar o bloquear$/).first().click();
  await other.button(/^Bloquear/).click();
  await other.id('confirm-accept').click();
  await expect.poll(async () => (await other.saved()).blockedIds).toHaveLength(1);

  await page.goto(chat);
  await expect(app.id('composer')).toHaveValue('');
});
