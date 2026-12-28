import { router, type Href } from 'expo-router';

const REPEAT_MS = 500;
let last = { key: '', at: 0 };

/** Un segundo toque durante la transición no abre la pantalla dos veces ni vuelve dos lugares. */
function once(key: string, run: () => void) {
  const at = Date.now();
  if (key === last.key && Math.abs(at - last.at) < REPEAT_MS) return;
  last = { key, at };
  run();
}

export const openRoute = (href: Href) => once(JSON.stringify(href), () => router.push(href));

/** Vuelve, o va a `fallback` si no hay historial. `from` distingue pantallas, así volver rápido en dos seguidas funciona. */
export const goBackOr = (fallback: Href, from = '') =>
  once(`volver ${from}`, () => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  });

export const goBack = () => goBackOr('/');
