// Dibuja las portadas propias de las fechas: node scripts/tapas.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

import { coverIds } from '../src/data/covers.ts';
import { comprimir } from './tapas/comprimir.mjs';
import enVivo from './tapas/en-vivo.mjs';
import equipos from './tapas/equipos.mjs';
import { empezar } from './tapas/trazos.mjs';

const out = path.resolve(import.meta.dirname, '../assets/tapas');
const SIZE = 1080;
const portadas = { ...enVivo, ...equipos };

const drawn = Object.keys(portadas).sort().join();
if (drawn !== [...coverIds].sort().join()) throw new Error(`No coinciden con src/data/covers.ts: ${drawn}`);

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
let total = 0;
for (const id of coverIds) {
  empezar(id);
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" width="${SIZE}" height="${SIZE}">${portadas[id]()}</svg>`);
  const file = comprimir(await page.screenshot());
  writeFileSync(path.join(out, `${id}.png`), file);
  total += file.length;
}
await browser.close();
process.stdout.write(`${coverIds.length} portadas, ${Math.round(total / 1024)} KB.\n`);
