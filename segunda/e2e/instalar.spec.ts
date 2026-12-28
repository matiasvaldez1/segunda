import type { Page } from '@playwright/test';
import { expect, test } from './app';

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android = 'Mozilla/5.0 (Linux; Android 10; K';
const safari = `${iphone} Version/26.0 Mobile/15E148 Safari/604.1`;
const chrome = `${android}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36`;
const instagram = {
  ios: `${iphone} Mobile/22H20 Instagram 410.0.0 (iPhone15,2; iOS 18_7; es_AR)`,
  android: `${android}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 410.0.0 Android`,
};

declare global {
  interface Window { asked: number }
}

/** Imita el aviso de Chrome de Android, que no aparece en las pruebas. */
const offerPrompt = (page: Page, outcome: 'accepted' | 'dismissed') => page.evaluate((answer) => {
  window.asked = 0;
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => {
      window.asked += 1;
    },
    userChoice: Promise.resolve({ outcome: answer }),
  });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}, outcome);

test('la página trae todo lo que hace falta para instalarla', async ({ page, request }) => {
  await page.goto('/');
  expect(await page.title()).toBe('segunda.');
  const meta = (name: string) => page.locator(`meta[name="${name}"]`).getAttribute('content');
  expect(await meta('apple-mobile-web-app-title')).toBe('segunda.');
  expect(await meta('apple-mobile-web-app-capable')).toBe('yes');
  expect(await meta('theme-color')).toBe('#101110');
  expect(await meta('viewport')).toContain('viewport-fit=cover');

  const manifest = await (await request.get((await page.locator('link[rel=manifest]').getAttribute('href'))!)).json();
  expect(manifest).toMatchObject({ name: 'segunda.', short_name: 'segunda.', display: 'standalone', start_url: './', scope: './' });
  const icons = manifest.icons.map((icon: { purpose: string; sizes: string }) => `${icon.purpose} ${icon.sizes}`);
  expect(icons).toEqual(expect.arrayContaining(['any 192x192', 'any 512x512', 'maskable 512x512']));

  const apple = (await page.locator('link[rel=apple-touch-icon]').getAttribute('href'))!;
  const files = [...manifest.icons.map((icon: { src: string; sizes: string }) => ({ src: `/${icon.src}`, size: parseInt(icon.sizes, 10) })), { src: apple, size: 180 }];
  for (const { src, size } of files) {
    const drawn = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      let opaque = true;
      let reach = 0;
      for (let i = 0; i < width * height; i += 1) {
        if (data[i * 4 + 3] !== 255) opaque = false;
        if (data[i * 4 + 1]! > 60) reach = Math.max(reach, Math.hypot((i % width) + 0.5 - width / 2, Math.floor(i / width) + 0.5 - height / 2));
      }
      return { width, height, opaque, reach: reach / width };
    }, src);
    expect(drawn, src).toMatchObject({ width: size, height: size, opaque: true });
    // La S y el punto, dentro del círculo que Android nunca recorta.
    expect(drawn.reach, src).toBeGreaterThan(0.3);
    expect(drawn.reach, src).toBeLessThan(0.4);
  }
});

test('en una computadora no se ofrece instalar', async ({ app, page }) => {
  await page.goto('/');
  await expect(app.button('Seguir')).toBeVisible();
  expect(await offerPrompt(page, 'accepted')).toBe(false);
  await expect(page.getByTestId('install-offer')).toHaveCount(0);
  await app.skip();
  await app.tab(/Perfil/).click();
  await expect(app.text('Condiciones de prueba')).toBeVisible();
  await expect(page.getByText('Agregar al inicio')).toHaveCount(0);
});

test.describe('en Safari de iPhone', () => {
  test.use({ userAgent: safari });

  test('se ofrece antes de crear el perfil, se cierra para siempre y queda en Perfil', async ({ app, page }) => {
    await page.goto('/');
    await expect(app.id('install-offer')).toContainText('no pasa al ícono');
    await app.button('Cómo se hace').click();
    await expect(app.text('Elegí “Agregar a inicio”')).toBeVisible();
    await expect(app.text('Creá tu perfil después, cuando la abras desde el ícono.')).toBeVisible();
    await app.button('Listo').click();
    await expect(app.text('Elegí “Agregar a inicio”')).toHaveCount(0);

    await app.button('Cerrar esta ayuda').click();
    await expect(page.getByTestId('install-offer')).toHaveCount(0);
    await app.reload();
    await expect(app.button('Seguir')).toBeVisible();
    await expect(page.getByTestId('install-offer')).toHaveCount(0);

    await app.fillProfile();
    await app.tab(/Perfil/).click();
    await app.button('Agregar al inicio').click();
    await expect(app.text('Tu perfil y tus planes siguen acá. En la app del inicio empezás de nuevo.')).toBeVisible();
  });

  test('abierta desde el ícono no ofrece nada', async ({ app, page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto('/');
    await expect(app.button('Seguir')).toBeVisible();
    await expect(page.getByTestId('install-offer')).toHaveCount(0);
    await app.skip();
    await app.tab(/Perfil/).click();
    await expect(app.text('Condiciones de prueba')).toBeVisible();
    await expect(page.getByText('Agregar al inicio')).toHaveCount(0);
  });
});

test.describe('en Chrome de Android', () => {
  test.use({ userAgent: chrome });

  test('usa el aviso del navegador y desaparece al instalar', async ({ app, page }) => {
    await page.goto('/');
    await expect(app.button('Cómo se hace')).toBeVisible();
    expect(await offerPrompt(page, 'accepted')).toBe(true);
    await app.button('Agregar').click();
    expect(await page.evaluate(() => window.asked)).toBe(1);
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect(page.getByTestId('install-offer')).toHaveCount(0);
    await app.reload();
    await expect(app.button('Seguir')).toBeVisible();
    await expect(page.getByTestId('install-offer')).toHaveCount(0);
  });

  test('si se rechaza el aviso no insiste, y Perfil explica el menú', async ({ app, page }) => {
    await page.goto('/');
    await expect(app.id('install-offer')).toBeVisible();
    await offerPrompt(page, 'dismissed');
    await app.button('Agregar').click();
    await expect(page.getByTestId('install-offer')).toHaveCount(0);
    await app.skip();
    await app.tab(/Perfil/).click();
    await app.button('Agregar al inicio').click();
    await expect(app.text('Abrí el menú del navegador')).toBeVisible();
  });
});

for (const [name, browser] of [['ios', 'Safari'], ['android', 'Chrome']] as const) {
  test.describe(`dentro de Instagram, ${name}`, () => {
    test.use({ userAgent: instagram[name] });

    test(`propone abrirla en ${browser} y da el enlace`, async ({ app, page, baseURL }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } });
      });
      await page.goto('/');
      await expect(app.text(`Mejor abrila en ${browser}`)).toBeVisible();
      await app.button('Cómo se hace').click();
      await expect(app.button('Abrir en Chrome')).toHaveCount(name === 'android' ? 1 : 0);
      await app.button('Copiar enlace').click();
      await expect(app.text(`${baseURL}/`)).toBeVisible();
      await page.evaluate(() => {
        navigator.clipboard.writeText = async () => undefined;
      });
      await app.button('Copiar enlace').click();
      await expect(app.button('Enlace copiado')).toBeVisible();
    });
  });
}

test('con los márgenes de un teléfono, nada queda tapado arriba ni abajo', async ({ app, page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Solo Chrome permite simular la zona segura');
  const session = await page.context().newCDPSession(page);
  // Los nombres nuevos de Chrome todavía no están en los tipos de Playwright.
  await session.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } } as never);
  await page.goto('/');
  const { height } = page.viewportSize()!;
  const logo = (await page.getByRole('heading', { name: 'Segunda', exact: true }).boundingBox())!;
  expect(logo.y).toBeGreaterThanOrEqual(59);
  const skip = (await app.button('Solo mirar fechas').boundingBox())!;
  expect(skip.y + skip.height).toBeLessThanOrEqual(height - 34);
  await app.skip();
  const tab = (await app.tab(/Perfil/).boundingBox())!;
  expect(tab.y + tab.height).toBeLessThanOrEqual(height - 34);
});
