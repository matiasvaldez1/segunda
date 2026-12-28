import type { Locator, Page } from '@playwright/test';

type Simulated = { keyboard: number; offsetTop: number; scale: number };

declare global {
  interface Window { simulateViewport: (next: Partial<Simulated>) => void }
}

/**
 * Reemplaza `visualViewport` para imitar un teclado que tapa la página sin achicarla, como en iPhone y en Chrome de Android.
 * No es un iPhone: el orden y los tiempos de los eventos hay que mirarlos en uno real.
 */
export async function simulatePhone(page: Page) {
  await page.addInitScript(() => {
    const now: Simulated = { keyboard: 0, offsetTop: 0, scale: 1 };
    const fake = new EventTarget();
    const read = (get: () => number) => ({ get, configurable: true });
    Object.defineProperties(fake, {
      height: read(() => (innerHeight - now.keyboard) / now.scale),
      width: read(() => innerWidth / now.scale),
      scale: read(() => now.scale),
      offsetTop: read(() => now.offsetTop),
      offsetLeft: read(() => 0),
      pageTop: read(() => scrollY + now.offsetTop),
      pageLeft: read(() => 0),
    });
    Object.defineProperty(window, 'visualViewport', { value: fake, configurable: true });
    window.addEventListener('resize', () => fake.dispatchEvent(new Event('resize')));
    window.simulateViewport = (next) => {
      const resized = next.keyboard !== undefined || next.scale !== undefined;
      Object.assign(now, next);
      fake.dispatchEvent(new Event(resized ? 'resize' : 'scroll'));
    };
  });
}

export const viewport = (page: Page, next: Partial<Simulated>) => page.evaluate((value) => window.simulateViewport(value), next);

export async function edges(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { top: box.y, bottom: box.y + box.height };
}
