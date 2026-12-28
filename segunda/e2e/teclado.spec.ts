import type { Page } from '@playwright/test';

import { expect, test, type App } from './app';
import { edges, simulatePhone, viewport } from './telefono';

const KEYBOARD = 336;

test.beforeEach(({ page }) => simulatePhone(page));

/** Lo mismo que agrega scripts/publicar-web.mjs a public/index.html. */
async function withNotice(page: Page) {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    const html = (await response.text())
      .replace('</style>', 'body { display: flex; flex-direction: column; } #root { height: auto; min-height: 0; } #aviso { margin: 0; padding: 7px 16px; font: 13px/18px sans-serif; color: #acafa9; } [data-apretado] #aviso { display: none; }</style>')
      .replace('<div id="root">', '<p id="aviso">Es una prueba: la gente y los chats son simulados.</p><div id="root">');
    await route.fulfill({ response, body: html });
  });
}

const screen = (app: App) => app.page.viewportSize()!.height;
const screenWidth = (app: App) => app.page.viewportSize()!.width;
const active = (app: App) => app.page.evaluate(() => {
  const node = document.activeElement;
  return node?.getAttribute('data-testid') ?? node?.getAttribute('aria-label') ?? node?.nodeName;
});

/** El pie llega justo hasta el teclado y el campo enfocado queda entero, entre el encabezado y el pie. */
async function expectAbove(app: App, field: ReturnType<App['field']>, footer: ReturnType<App['field']>, offsetTop = 0, keyboard = KEYBOARD) {
  const limit = screen(app) - keyboard + offsetTop;
  await expect.poll(async () => limit - (await edges(footer)).bottom).toBeGreaterThanOrEqual(0);
  expect(limit - (await edges(footer)).bottom).toBeLessThanOrEqual(14);
  const header = await edges(app.button(/^(Volver|Cerrar)$/));
  expect(header.top).toBeGreaterThanOrEqual(offsetTop);
  await expect.poll(async () => (await edges(footer)).top - (await edges(field)).bottom).toBeGreaterThanOrEqual(0);
  expect((await edges(field)).top).toBeGreaterThanOrEqual(header.bottom);
}

/** Con el teléfono acostado solo entra lo que se escribe: tiene que verse entero y sin nada encima. */
async function expectAlone(app: App, field: ReturnType<App['field']>, keyboard: number) {
  const limit = screen(app) - keyboard;
  await expect(app.button(/^(Volver|Cerrar)$/)).toBeHidden();
  await expect.poll(async () => limit - (await edges(field)).bottom).toBeGreaterThanOrEqual(0);
  await expect.poll(async () => (await edges(field)).top).toBeGreaterThanOrEqual(0);
  const covered = () => field.evaluate((node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return [top + 3, (top + bottom) / 2, bottom - 3].some((y) => !node.contains(document.elementFromPoint((left + right) / 2, y)));
  });
  await expect.poll(covered).toBe(false);
}

/** Al cerrarse no queda nada corrido. */
async function expectRestored(app: App, footer: ReturnType<App['field']>, before: { top: number; bottom: number }) {
  await expect.poll(() => edges(footer)).toEqual(before);
  expect(await app.page.evaluate(() => [document.body.style.height, document.body.style.transform, scrollY])).toEqual(['', '', 0]);
}

test('chat: el campo queda sobre el teclado, enviar no lo cierra y al cerrarse vuelve a su lugar', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  for (let i = 1; i <= 12; i++) await app.send(`Mensaje ${i}`);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await app.wait(1000);
  const composer = app.id('composer');
  const before = await edges(composer);

  await app.field('Mensaje').click();
  await viewport(page, { keyboard: KEYBOARD });
  await expect.poll(async () => screen(app) - KEYBOARD - (await edges(composer)).bottom).toBeGreaterThanOrEqual(0);
  expect(screen(app) - KEYBOARD - (await edges(composer)).bottom).toBeLessThanOrEqual(14);
  const last = app.text('Mensaje 12');
  expect((await edges(last)).bottom).toBeLessThan((await edges(composer)).top);

  await composer.fill('Con el teclado abierto');
  await page.evaluate(() => {
    const field = document.activeElement!;
    field.addEventListener('blur', () => { field.setAttribute('data-perdio-foco', ''); });
  });
  await app.button('Enviar').click();
  await expect(composer).toHaveValue('');
  expect(await active(app)).toBe('composer');
  // Un segundo toque cae sobre el botón ya apagado.
  const { top, bottom } = await edges(app.button('Enviar'));
  await page.mouse.click(screenWidth(app) - 40, (top + bottom) / 2);
  await expect(page.locator('[data-perdio-foco]')).toHaveCount(0);
  const sent = await edges(app.text('Con el teclado abierto'));
  expect(sent.bottom).toBeLessThan((await edges(composer)).top);
  expect(sent.top).toBeGreaterThan(0);

  await viewport(page, { offsetTop: 140 });
  await expect.poll(async () => screen(app) - KEYBOARD + 140 - (await edges(composer)).bottom).toBeGreaterThanOrEqual(0);
  expect((await edges(app.button('Volver'))).top).toBeGreaterThanOrEqual(140);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await viewport(page, { keyboard: 0, offsetTop: 0 });
  await expectRestored(app, composer, before);
});

test('chat: escribir muchas líneas no empuja el campo debajo del teclado', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.field('Mensaje').click();
  await viewport(page, { keyboard: KEYBOARD });
  await app.id('composer').fill(Array.from({ length: 9 }, (_, i) => `renglón ${i}`).join('\n'));
  await expect.poll(async () => screen(app) - KEYBOARD - (await edges(app.id('composer'))).bottom).toBeGreaterThanOrEqual(0);
  const send = await edges(app.button('Enviar'));
  expect(send.bottom).toBeLessThanOrEqual(screen(app) - KEYBOARD);
});

test('Sumar fecha: el campo de más abajo y el botón quedan a la vista', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  await app.id('extras').click();
  const footer = app.id('submit');
  const before = await edges(footer);
  await app.field(/Entradas/).click();
  await viewport(page, { keyboard: KEYBOARD });
  await expectAbove(app, app.field(/Entradas/), footer);
  await viewport(page, { offsetTop: 200 });
  await expectAbove(app, app.field(/Entradas/), footer, 200);

  await app.field(/Quiénes tocan/).click();
  await app.wait(300);
  await expectAbove(app, app.field(/Quiénes tocan/), footer, 200);
  await app.id('submit').click();
  await expect(app.id('summary')).toBeVisible();

  await viewport(page, { keyboard: 0, offsetTop: 0 });
  await expectRestored(app, footer, before);
});

test('perfil: el campo de bandas y Guardar quedan sobre el teclado', async ({ app, page }) => {
  await app.start();
  await app.tab(/Perfil/).click();
  await app.button('Editar').click();
  const footer = app.button('Guardar');
  const before = await edges(footer);
  await app.field('Bandas').click();
  await viewport(page, { keyboard: KEYBOARD });
  await expectAbove(app, app.field('Bandas'), footer);
  for (const band of ['Mi Amigo Invencible', 'Bandalos Chinos']) {
    await app.field('Bandas').fill(band);
    await app.button('Sumar').click();
    await expect(app.button(`Sacar ${band}`)).toBeAttached();
    expect(await active(app)).toBe('Bandas');
  }
  await expectAbove(app, app.field('Bandas'), footer);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await app.wait(300);
  await viewport(page, { keyboard: 0 });
  await expectRestored(app, footer, before);
});

test('reportar: el detalle queda entero y el botón de abajo se puede tocar', async ({ app, page }) => {
  await app.start();
  await app.open('/reportar?kind=gig&gigId=fin-del-mundo-2027-01-08');
  await app.field(/Detalle/).click();
  await viewport(page, { keyboard: KEYBOARD });
  await expectAbove(app, app.field(/Detalle/), app.button('Guardar reporte'));
  await app.button('Guardar reporte').click();
  await expect(app.text('Elegí un motivo.')).toBeInViewport({ ratio: 1 });
});

test('mapa: se achica y deja lugar a los dos campos, también en una pantalla baja', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar/mapa');
  await app.id('venue-map-surface').click({ position: { x: 185, y: 345 } });
  const footer = app.id('use-place');
  const map = page.getByTestId('venue-map');
  const before = (await map.boundingBox())!.height;
  for (const field of ['Nombre del lugar', 'Dirección']) {
    await app.field(field).click();
    await viewport(page, { keyboard: KEYBOARD });
    await expectAbove(app, app.field(field), footer);
  }
  expect((await map.boundingBox())!.height).toBeLessThan(before);
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 568 });
  await viewport(page, { keyboard: 290 });
  await expectAbove(app, app.field('Dirección'), footer, 0, 290);
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 740 });
  await viewport(page, { keyboard: 0 });
  await expect.poll(async () => (await map.boundingBox())!.height).toBeGreaterThan(200);
});

test('elegir lugar: acortar la lista al escribir no cierra el teclado', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar/lugar');
  await app.field('Buscar lugar').click();
  await viewport(page, { keyboard: KEYBOARD });
  await page.getByTestId('venue-niceto').evaluate((row) => {
    let view = row.parentElement!;
    while (!/auto|scroll/.test(getComputedStyle(view).overflowY)) view = view.parentElement!;
    view.scrollTop = 2000;
  });
  await app.wait(300);
  await app.field('Buscar lugar').pressSequentially('nice');
  await expect(app.id('venue-niceto')).toBeInViewport();
  await app.wait(300);
  expect(await active(app)).toBe('Buscar lugar');
  await expect(app.field('Buscar lugar')).toHaveValue('nice');
  expect((await edges(app.id('place-missing'))).bottom).toBeLessThanOrEqual(screen(app) - KEYBOARD);
});

test('una hoja con campos entra entera sobre el teclado', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  await app.id('date-time').click();
  await app.radio('Hoy').click();
  await app.radio('Otra').click();
  const footer = app.id('use-date-time');
  const before = await edges(footer);
  await app.id('time').focus();
  await viewport(page, { keyboard: KEYBOARD, offsetTop: 90 });
  const limit = screen(app) - KEYBOARD + 90;
  await expect.poll(async () => limit - (await edges(footer)).bottom).toBeGreaterThanOrEqual(0);
  await expect.poll(async () => (await edges(footer)).top - (await edges(app.id('time'))).bottom).toBeGreaterThanOrEqual(0);
  expect((await edges(app.page.getByRole('dialog').getByText('Día y hora'))).top).toBeGreaterThanOrEqual(90);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await viewport(page, { keyboard: 0, offsetTop: 0 });
  await expectRestored(app, footer, before);
});

test('agrandar con los dedos, las barras del navegador y girar no se toman por teclado', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  const footer = app.id('submit');
  const before = await edges(footer);
  await app.field('Nombre de la fecha').click();
  const still = async () => {
    await app.wait(300);
    expect(await page.evaluate(() => document.body.style.height)).toBe('');
    expect(await edges(footer)).toEqual(before);
  };
  await viewport(page, { scale: 2, offsetTop: 180 });
  await still();
  await viewport(page, { scale: 1, offsetTop: 0, keyboard: 85 });
  await still();
  await viewport(page, { keyboard: 0 });

  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await app.wait(300);
  expect(await page.evaluate(() => document.body.style.height)).toBe('');
  await viewport(page, { keyboard: 190 });
  await expectAlone(app, app.field('Nombre de la fecha'), 190);
  await expect(footer).toBeHidden();
  await page.setViewportSize({ width, height });
  await viewport(page, { keyboard: KEYBOARD });
  await expectAbove(app, app.field('Nombre de la fecha'), footer);

  // Con el teclado abierto, mover la vista agrandada no arrastra la página.
  await viewport(page, { scale: 1.8, offsetTop: 150 });
  await expectAbove(app, app.field('Nombre de la fecha'), footer);
  await viewport(page, { scale: 1, offsetTop: 0, keyboard: 0 });
  await expectRestored(app, footer, before);
});

for (const [phone, size, keyboard] of [
  ['iPhone', { width: 750, height: 342 }, 210],
  ['Android', { width: 740, height: 320 }, 170],
] as const) {
  test(`acostado, medidas de ${phone}: siempre se ve lo que se escribe`, async ({ app, page }) => {
    await withNotice(page);
    await page.setViewportSize(size);
    const write = async (field: ReturnType<App['field']>, text: string) => {
      await field.click();
      await viewport(page, { keyboard });
      await field.fill(text);
      await app.wait(300);
      await expectAlone(app, field, keyboard);
      await expect(page.locator('#aviso')).toBeHidden();
    };
    const close = async () => {
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await app.wait(300);
      await viewport(page, { keyboard: 0 });
      await expect(page.locator('#aviso')).toBeVisible();
      await expect(app.button(/^(Volver|Cerrar)$/)).toBeVisible();
    };

    await page.goto('/');
    await app.checkbox(/18 años/).click();
    await app.radio('25 a 34').click();
    await app.button('Seguir').click();
    await write(app.field('Alias'), 'vinilo rayado');
    await close();
    await app.button('Seguir').click();
    await write(app.field('Bandas'), 'Fin del Mundo');
    await close();
    await app.checkbox('Shoegaze').click();
    await app.radio('Una o dos veces por mes').click();
    await app.button('Seguir').click();
    await app.button('Crear perfil').click();
    await expect(app.id('agenda-scroll')).toBeVisible();

    await app.open('/perfil/editar');
    await write(app.field('Alias'), 'vinilo dos');
    await write(app.field('Bandas'), 'Bandalos Chinos');
    await close();

    await app.open('/sumar');
    await app.id('extras').click();
    for (const name of ['Nombre de la fecha', /Quiénes tocan/, /Entradas/]) await write(app.field(name), 'algo');
    await close();
    await expect(app.id('submit')).toBeInViewport({ ratio: 1 });

    await app.open('/sumar/lugar');
    await write(app.field('Buscar lugar'), 'niceto club');
    const row = await edges(app.id('venue-niceto'));
    expect(row.top).toBeLessThan(size.height - keyboard - 30);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());

    await app.open('/reportar?kind=gig&gigId=fin-del-mundo-2027-01-08');
    await write(app.field(/Detalle/), 'Dice otra hora');
    await close();
    await expect(app.button('Guardar reporte')).toBeInViewport({ ratio: 1 });

    await app.open('/sumar/mapa');
    await app.id('venue-map-surface').click({ position: { x: 60, y: 100 } });
    for (const name of ['Nombre del lugar', 'Dirección']) await write(app.field(name), 'Galpón');
    await close();
    await expect(app.id('venue-map-surface')).toBeInViewport();

    await app.openChat();
    await write(app.field('Mensaje'), 'Estoy en la puerta');
    await app.button('Enviar').click();
    await expect(app.id('composer')).toHaveValue('');
    const sent = await edges(app.text('Estoy en la puerta'));
    expect(sent.top).toBeGreaterThanOrEqual(0);
    expect(sent.bottom).toBeLessThanOrEqual((await edges(app.id('composer'))).top);
    await app.field('Mensaje').fill(Array.from({ length: 9 }, (_, i) => `renglón ${i}`).join('\n'));
    await expectAlone(app, app.field('Mensaje'), keyboard);
  });
}

test('mapa acostado: la indicación y el botón se alcanzan sin que el pie los tape', async ({ app, page }) => {
  await app.start();
  await page.setViewportSize({ width: 750, height: 342 });
  await app.open('/sumar/mapa?nombre=Galp%C3%B3n');
  await app.id('venue-map-surface').waitFor();
  await expect(app.text(/^Tocá el mapa donde queda/)).toBeInViewport({ ratio: 1 });
  await app.id('venue-map-surface').click({ position: { x: 60, y: 100 } });
  await app.id('use-place').scrollIntoViewIfNeeded();
  await expect(app.id('use-place')).toBeInViewport({ ratio: 1 });
});

test('si el navegador achica la página en vez de taparla, no se descuenta dos veces', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar/mapa');
  await app.id('venue-map-surface').click({ position: { x: 185, y: 345 } });
  const before = (await page.getByTestId('venue-map').boundingBox())!.height;
  await app.field('Nombre del lugar').click();
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width, height: height - KEYBOARD });
  await expectAbove(app, app.field('Nombre del lugar'), app.id('use-place'), 0, 0);
  expect((await page.getByTestId('venue-map').boundingBox())!.height).toBeLessThan(before);
});

test('con la franja de aviso arriba, el pie sigue sobre el teclado', async ({ app, page }) => {
  await withNotice(page);
  await app.start();
  await app.openChat();
  const composer = app.id('composer');
  const before = await edges(composer);
  await app.field('Mensaje').click();
  await viewport(page, { keyboard: KEYBOARD, offsetTop: 60 });
  const limit = screen(app) - KEYBOARD + 60;
  await expect.poll(async () => limit - (await edges(composer)).bottom).toBeGreaterThanOrEqual(0);
  expect(limit - (await edges(composer)).bottom).toBeLessThanOrEqual(14);
  expect((await edges(page.locator('#aviso'))).top).toBeCloseTo(60, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await viewport(page, { keyboard: 0, offsetTop: 0 });
  await expectRestored(app, composer, before);
});

test('un campo tocado mientras se cierra una hoja conserva el foco y lo escrito', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  await app.id('date-time').click();
  await expect(app.radio('Hoy')).toBeVisible();
  await app.button('Cerrar').click({ position: { x: 20, y: 20 } });
  await app.field('Nombre de la fecha').focus();
  await page.keyboard.type('Humedad', { delay: 60 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await active(app)).toBe('Nombre de la fecha');
  await expect(app.field('Nombre de la fecha')).toHaveValue('Humedad');

  await app.id('date-time').click();
  await app.button('Cerrar').click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(app.id('date-time')).toBeFocused();
});
