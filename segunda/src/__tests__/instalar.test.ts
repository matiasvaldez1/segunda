import { chromeIntent, installWay } from '@/features/instalar/way';
import { readEntry } from '@/lib/entry';

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const android = 'Mozilla/5.0 (Linux; Android 16; Pixel 9';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const way = (ua: string, touchPoints = 5) => installWay({ ua, touchPoints });

test.each([
  ['Safari de iPhone', `${iphone} Version/26.0 Mobile/15E148 Safari/604.1`, 'ios'],
  ['Chrome de iPhone', `${iphone} CriOS/143.0 Mobile/15E148 Safari/604.1`, 'ios'],
  ['Instagram de iPhone', `${iphone} Mobile/22H20 Instagram 410.0.0 (iPhone15,2; iOS 18_7; es_AR)`, 'ios-embedded'],
  ['una ventana de otra app en iPhone', `${iphone} Mobile/15E148`, 'ios-embedded'],
  ['la app de Google en iPhone', `${iphone} GSA/399.0 Mobile/15E148 Safari/604.1`, 'ios-embedded'],
  ['Chrome de Android', `${android}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36`, 'android'],
  ['Firefox de Android', 'Mozilla/5.0 (Android 16; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0', 'android'],
  ['Instagram de Android', `${android}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0 Mobile Safari/537.36 Instagram 410.0.0 Android`, 'android-embedded'],
  ['iPad', mac, 'ios'],
])('reconoce %s', (_, ua, expected) => {
  expect(way(ua)).toBe(expected);
});

test('en una computadora no hay nada que ofrecer', () => {
  expect(way(mac, 0)).toBeNull();
  expect(way('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 10)).toBeNull();
});

test('el enlace a Chrome conserva la carpeta y vuelve a la página si no hay Chrome', () => {
  expect(chromeIntent('https://ejemplo.com/segunda/')).toBe(
    'intent://ejemplo.com/segunda/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fejemplo.com%2Fsegunda%2F;end',
  );
});

test('lee la versión y la carpeta de la página publicada', () => {
  const page = (base: string) => `<link href="${base}/manifest.json"><script src="${base}/_expo/static/js/web/entry-0a1b2c.js" defer></script>`;
  expect(readEntry(page('/segunda'))).toEqual({ base: '/segunda', version: '0a1b2c' });
  expect(readEntry(page(''))).toEqual({ base: '', version: '0a1b2c' });
  expect(readEntry('<script src="/node_modules/expo-router/entry.bundle?platform=web"></script>')).toBeNull();
});
