// Flyers de las fechas publicadas, solo para la prueba privada: tienen derechos de terceros.
// npm run flyers              baja los que faltan
// npm run flyers -- --quitar  los borra y la app vuelve a las tapas propias
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');
const dir = path.join(root, 'assets/flyers');
const MAX_WIDTH = 1000;
const PAUSE = { 'www.cckonex.org': 10_000 };

const agenda = JSON.parse(/= (\[[\s\S]*\]);\s*$/.exec(readFileSync(path.join(root, 'src/data/agenda.generated.ts'), 'utf8'))[1]);
const file = (id) => path.join(dir, `${id}.jpg`);

function urls() {
  const found = new Map();
  for (const source of ['niceto', 'konex', 'livepass']) {
    for (const row of JSON.parse(readFileSync(path.join(root, `agenda/muestras/${source}.json`), 'utf8'))) {
      if (!row.image_url) continue;
      const url = source === 'konex' ? row.image_url.replace(/-\d+x\d+(?=\.\w+$)/, '') : row.image_url;
      found.set(`${source}:${row.external_id}`, url);
    }
  }
  return found;
}

/** Achica, vuelve a codificar sin metadatos y saca el marco blanco si está en los cuatro lados. */
function encode({ data, maxWidth }) {
  return createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])).then((image) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = image.width;
    canvas.height = image.height;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    const white = (x, y) => [0, 1, 2].every((c) => pixels[(y * image.width + x) * 4 + c] > 244);
    const span = (length, test) => {
      let n = 0;
      while (n < length / 4 && test(n)) n += 1;
      return n;
    };
    const rows = (y) => Array.from({ length: 50 }, (_, i) => Math.floor((i * image.width) / 50)).every((x) => white(x, y));
    const cols = (x) => Array.from({ length: 50 }, (_, i) => Math.floor((i * image.height) / 50)).every((y) => white(x, y));
    const edges = [
      span(image.height, rows), span(image.height, (n) => rows(image.height - 1 - n)),
      span(image.width, cols), span(image.width, (n) => cols(image.width - 1 - n)),
    ];
    const [top, bottom, left, right] = edges.every((n) => n > image.width * 0.02) ? edges.map((n) => n + 6) : [0, 0, 0, 0];
    const width = image.width - left - right;
    const height = image.height - top - bottom;
    const scale = Math.min(1, maxWidth / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.drawImage(image, left, top, width, height, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84).split(',')[1];
  });
}

function jpegSize(buffer) {
  let at = 2;
  while (at < buffer.length) {
    const marker = buffer[at + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buffer.readUInt16BE(at + 5), width: buffer.readUInt16BE(at + 7) };
    at += 2 + buffer.readUInt16BE(at + 2);
  }
  throw new Error('JPEG sin tamaño');
}

const failed = [];
if (process.argv.includes('--quitar')) rmSync(dir, { recursive: true, force: true });
else {
  mkdirSync(dir, { recursive: true });
  const ids = new Set(agenda.map((e) => `${e.id}.jpg`));
  for (const name of readdirSync(dir)) if (!ids.has(name)) rmSync(path.join(dir, name));
  const missing = agenda.filter((e) => !existsSync(file(e.id)));
  if (missing.length > 0) {
    const source = urls();
    const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
    const page = await browser.newPage();
    for (const entry of missing) {
      const url = source.get(`${entry.source}:${entry.externalId}`);
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; agenda-research/0.1)' } });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = Buffer.from(await response.arrayBuffer()).toString('base64');
        writeFileSync(file(entry.id), Buffer.from(await page.evaluate(encode, { data, maxWidth: MAX_WIDTH }), 'base64'));
      } catch (error) {
        failed.push(`${entry.name}: ${error.message}`);
      }
      await sleep(url ? PAUSE[new URL(url).hostname] ?? 3000 : 0);
    }
    await browser.close();
  }
}

const ready = agenda.filter((e) => existsSync(file(e.id)));
const lines = ready.map((e) => {
  const { width, height } = jpegSize(readFileSync(file(e.id)));
  return `  '${e.id}': { source: require('@/assets/flyers/${e.id}.jpg'), ratio: ${(width / height).toFixed(3)} },\n`;
});
writeFileSync(path.join(root, 'src/data/flyers.generated.ts'), `// Generado por npm run flyers. Con derechos de terceros: quitar antes de publicar la app.
export const flyers: Record<string, { source: number; ratio: number } | undefined> = {
${lines.join('')}};
`);
process.stdout.write(`${ready.length} de ${agenda.length} fechas con flyer.\n${failed.map((f) => `  Falló ${f}\n`).join('')}`);
