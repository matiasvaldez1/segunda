// Achica assets/icon.png para la web instalable: node scripts/iconos.mjs
// La S y el punto entran en la zona segura de "maskable" (círculo del 80 %), así que sirve el mismo dibujo.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/iconos');
const source = `data:image/png;base64,${readFileSync(path.join(root, 'assets/icon.png')).toString('base64')}`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const size of [180, 192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}img{display:block;width:${size}px;height:${size}px}</style><img src="${source}">`);
  await page.locator('img').evaluate((image) => image.decode());
  writeFileSync(path.join(out, `${size}.png`), await page.screenshot());
}
await browser.close();
