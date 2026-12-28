import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 8099);
const webkit = process.env.E2E_BROWSER === 'webkit';

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...(webkit ? { browserName: 'webkit' as const } : { channel: process.env.E2E_CHANNEL ?? 'chrome' }),
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    // WebKit en Windows tarda más en dejar quieto lo que se toca si la compu está ocupada.
    actionTimeout: webkit ? 15_000 : 8_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chico-claro', use: { viewport: { width: 360, height: 740 }, colorScheme: 'light', contextOptions: { reducedMotion: 'reduce' } } },
    { name: 'comun-oscuro', use: { viewport: { width: 390, height: 844 }, colorScheme: 'dark' } },
  ],
  webServer: {
    command: `node serve.mjs ../dist-e2e ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
