// Dibuja public/compartir.png, la vista previa del enlace en WhatsApp: node scripts/compartir.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

import { wordmark } from '../src/components/logo-paths.ts';

const root = path.resolve(import.meta.dirname, '..');
const data = (type, file) => `data:${type};base64,${readFileSync(path.join(root, 'assets', file)).toString('base64')}`;
const font = (weight, name) => `@font-face{font-family:DM;font-weight:${weight};src:url(${data('font/ttf', `fonts/DMSans-${name}.ttf`)})}`;

const { viewBox, letters, dot } = wordmark;
const logo = `<svg viewBox="${viewBox}"><path fill="#f6f6f1" d="${letters}"/><circle fill="#c4f276" cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}"/></svg>`;

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
  ${font(500, 'Medium')}
  body { margin: 0; display: flex; height: 630px; background: #101110; color: #f5f5ef; font-family: DM; }
  main { flex: 1; padding: 0 56px; display: flex; flex-direction: column; justify-content: center; gap: 28px; }
  svg { display: block; overflow: visible; width: 464px; }
  p { margin: 0; font-size: 40px; font-weight: 500; line-height: 1.25; }
  img { width: 600px; height: 630px; object-fit: cover; }
</style><main>${logo}<p>Encontrá con quién ir a una fecha indie en Buenos Aires.</p></main><img src="${data('image/png', 'tapas/publico.png')}">`);
await page.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
writeFileSync(path.join(root, 'public/compartir.png'), await page.screenshot());
await browser.close();
