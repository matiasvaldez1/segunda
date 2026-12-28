import { useEffect, useSyncExternalStore } from 'react';

import { useFlush, useGetStartup, useStartup } from '@/store';
import type { UpdateResult } from './app-version';
import { readEntry } from './entry';
import { hasUnsaved } from './unsaved.web';

const TRIED = 'segunda:version';
const EVERY = 15 * 60_000;
const MIN_GAP = 60_000;

const running = readEntry([...document.scripts].map((script) => `src="${script.getAttribute('src') ?? ''}"`).join(' '));

let newer: string | null = null;
let checkedAt = -Infinity;
let touched = false;
let fresh = true;
let updating = false;
let failure: 'offline' | 'unsafe' | null = null;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((listener) => listener());

/** Carpeta donde se sirve la app, por ejemplo `/segunda`. */
export const basePath = () => running?.base ?? '';

const get = (url: string, cache: RequestCache) => fetch(url, { cache, signal: AbortSignal.timeout(10_000) });

async function ask(): Promise<'newer' | 'current' | 'offline'> {
  if (!running) return 'current';
  checkedAt = Date.now();
  const published = await get(`${running.base}/`, 'no-store')
    .then(async (response) => (response.ok ? readEntry(await response.text()) : null))
    .catch(() => null);
  if (!published) {
    // Sin respuesta no cuenta como mirada: se repite apenas vuelva la conexión.
    checkedAt = -Infinity;
    return 'offline';
  }
  newer = published.version === running.version ? null : published.version;
  if (failure === 'offline') failure = null;
  publish();
  return newer === null ? 'current' : 'newer';
}

/** `true` solo si esta consulta respondió y hay una versión nueva. */
const check = async () => (await ask()) === 'newer';

export const lookForUpdate = () => void check();

const tried = () => {
  try {
    return sessionStorage.getItem(TRIED);
  } catch {
    return null;
  }
};

/** Recargó por esta misma versión y sigue la vieja: repetirlo solo haría un ciclo. */
const stuck = () => newer !== null && tried() === newer;

type Reload = { flush: () => Promise<boolean>; allowed?: () => boolean };

/**
 * Renueva la copia guardada de esta dirección: si no, la recarga podría traer otra vez la vieja.
 * En GitHub Pages las rutas internas responden 404 con la app adentro: vale que venga la app, no el código.
 */
const pageArrives = () =>
  get(window.location.href, 'reload')
    .then(async (response) => (response.ok || response.status === 404) && readEntry(await response.text()) !== null)
    .catch(() => false);

async function reload({ flush, allowed = () => true }: Reload): Promise<UpdateResult | 'dismissed'> {
  if (!(await pageArrives())) return 'offline';
  if (!allowed()) return 'dismissed';
  if (!(await flush())) return 'unsafe';
  try {
    sessionStorage.setItem(TRIED, newer ?? '');
  } catch {
    // Sin este permiso no se recarga sola: ver canReloadAlone.
  }
  window.location.reload();
  return 'reloading';
}

/** Para cuando algo falló: puede ser que falte un archivo de la versión vieja. */
export async function updateIfOld(flush: () => Promise<boolean>): Promise<boolean> {
  return (await check()) && !stuck() && (await reload({ flush })) === 'reloading';
}

/** Actualiza porque alguien lo pidió. `force` insiste aunque ya se haya recargado por esta versión. */
export async function updateNow(flush: () => Promise<boolean>, force: boolean): Promise<UpdateResult> {
  const found = await ask();
  if (found !== 'newer') return found;
  if (stuck() && !force) return 'stuck';
  return (await reload({ flush })) as UpdateResult;
}

/** Sin nada tocado ni escrito desde que se abrió o se volvió, recargar no saca nada de lugar. */
function canReloadAlone(): boolean {
  if (touched || hasUnsaved() || stuck()) return false;
  try {
    sessionStorage.setItem('segunda:prueba', '1');
    sessionStorage.removeItem('segunda:prueba');
  } catch {
    return false;
  }
  if (fresh) return true;
  const path = window.location.pathname.slice(basePath().length);
  return ['/', '/planes', '/chats', '/perfil'].includes(path) && !document.querySelector('[aria-modal="true"]');
}

const fail = (next: typeof failure) => {
  failure = next;
  publish();
};

/** Mira si hay una versión nueva al abrir, al volver y cada tanto. */
export function useVersionWatch(): void {
  const flush = useFlush();
  const getStartup = useGetStartup();
  const loading = useStartup().status === 'loading';
  useEffect(() => {
    if (!running || loading) return;
    // Con un aviso sobre los datos guardados en pantalla, recargar lo taparía.
    const allowed = () => getStartup() === 'ready' && canReloadAlone();
    const look = async (alone: boolean) => {
      if (document.visibilityState !== 'visible' || Date.now() - checkedAt < MIN_GAP) return;
      if (!(await check()) || !alone || !allowed()) return;
      if ((await reload({ flush, allowed })) === 'unsafe') fail('unsafe');
    };
    const touch = () => {
      touched = true;
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (touched) fresh = false;
      touched = false;
      void look(true);
    };
    const onTimer = () => void look(false);
    const onOnline = () => {
      if (failure === 'offline') fail(null);
      onTimer();
    };
    const events = ['pointerdown', 'keydown', 'click', 'input'] as const;
    events.forEach((name) => document.addEventListener(name, touch, true));
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    const timer = setInterval(onTimer, EVERY);
    void look(true);
    return () => {
      events.forEach((name) => document.removeEventListener(name, touch, true));
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, [flush, getStartup, loading]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

type Update = {
  /** stuck: ya recargó y sigue la vieja. offline: no hubo respuesta. unsafe: no se pudo guardar lo último y recargar lo perdería. */
  status: 'ready' | 'updating' | 'offline' | 'stuck' | 'unsafe';
  update: () => void;
};

const updateStatus = () => {
  if (newer === null) return null;
  return updating ? 'updating' : failure ?? (stuck() ? 'stuck' : 'ready');
};

async function updateFromBanner(flush: () => Promise<boolean>) {
  if (updating) return;
  updating = true;
  publish();
  const result = await reload({ flush, allowed: () => !hasUnsaved() });
  if (result === 'reloading') return;
  updating = false;
  fail(result === 'offline' || result === 'unsafe' ? result : null);
}

export function useUpdate(): Update | null {
  const flush = useFlush();
  const status = useSyncExternalStore(subscribe, updateStatus);
  return status && { status, update: () => void updateFromBanner(flush) };
}
