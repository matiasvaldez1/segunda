import { Buffer } from 'node:buffer';
import { crc32, deflateSync } from 'node:zlib';
import { createRequire } from 'node:module';

// Viene con Expo; solo se usa para leer la captura.
const { PNG } = createRequire(import.meta.url)('pngjs');

const COLORS = 32;
const near = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4);
  const check = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, check]);
};

/** Tintas planas: con una paleta corta alcanza. Las más usadas quedan exactas; el resto cubre los bordes suavizados. */
export function comprimir(source) {
  const { width, height, data } = PNG.sync.read(source);
  const counts = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const colors = [...counts].map(([key, count]) => ({ key, count, rgb: [key >> 16, (key >> 8) & 255, key & 255], gap: Infinity }));
  const palette = [];
  while (palette.length < Math.min(COLORS, colors.length)) {
    const next = colors.reduce((a, b) => (Math.min(b.gap, 1e5) * b.count > Math.min(a.gap, 1e5) * a.count ? b : a));
    if (next.gap === 0) break;
    palette.push(next.rgb);
    for (const color of colors) color.gap = Math.min(color.gap, near(color.rgb, next.rgb));
  }
  const index = new Map(colors.map(({ key, rgb }) => [key, palette.reduce((best, p, i) => (near(p, rgb) < near(palette[best], rgb) ? i : best), 0)]));
  const rows = Buffer.alloc(height * (width + 1));
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    rows[y * (width + 1) + 1 + x] = index.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('PLTE', Buffer.from(palette.flat())),
    chunk('IDAT', deflateSync(rows, { level: 9, memLevel: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
