// Dibuja los íconos de assets/ con los trazos del logo: node scripts/logo.mjs
// Después hay que correr scripts/iconos.mjs, que achica assets/icon.png para la web.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

import { monogram } from '../src/components/logo-paths.ts';

const assets = path.resolve(import.meta.dirname, '../assets');
const background = '#101110';
const colors = { ink: '#f6f6f1', dot: '#c4f276' };
const white = { ink: '#ffffff', dot: '#ffffff' };

// `share` es el ancho del dibujo sobre el del ícono. Entero entra en un círculo de diámetro 1,12 × share:
// hasta 0,71 para "maskable" (80 %) y hasta 0,59 para el frente de Android (66 %).
const icons = [
  { file: 'icon.png', size: 1024, share: 0.64, background, ...colors },
  { file: 'favicon.png', size: 48, share: 0.78, background, ...colors },
  { file: 'splash-icon.png', size: 512, share: 0.61, ...colors },
  { file: 'android-icon-foreground.png', size: 1024, share: 0.42, ...colors },
  { file: 'android-icon-monochrome.png', size: 1024, share: 0.42, ...white },
];

const { viewBox, letters, dot } = monogram;
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
const page = await browser.newPage();
for (const icon of icons) {
  await page.setViewportSize({ width: icon.size, height: icon.size });
  await page.setContent(`<style>
    body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${icon.background ?? 'transparent'}; }
    svg { overflow: visible; width: ${icon.share * 100}vw; }
  </style><svg viewBox="${viewBox}"><path fill="${icon.ink}" d="${letters}"/><circle fill="${icon.dot}" cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}"/></svg>`);
  writeFileSync(path.join(assets, icon.file), await page.screenshot({ omitBackground: !icon.background }));
}
await browser.close();
