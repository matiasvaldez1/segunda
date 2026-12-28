import { useSyncExternalStore } from 'react';

import type { Install } from './install';
import { installWay } from './way';

type InstallPrompt = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Mark = 'cerrada' | 'instalada';

const KEY = 'segunda:instalar';
const listeners = new Set<() => void>();

const readMark = () => {
  try {
    return localStorage.getItem(KEY) as Mark | null;
  } catch {
    return null;
  }
};

const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  || (navigator as { standalone?: boolean }).standalone === true;
const way = standalone ? null : installWay({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints });

let mark = readMark();
let event: InstallPrompt | null = null;
let current = build();

function build(): Install {
  const shown = mark === 'instalada' ? null : way;
  return { way: shown, offered: shown !== null && mark === null, dismiss: () => setMark('cerrada'), prompt: event ? ask : null };
}

function publish() {
  current = build();
  listeners.forEach((listener) => listener());
}

function setMark(next: Mark | null) {
  mark = next;
  try {
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  } catch {
    // Sin permiso para guardar, vale mientras la página esté abierta.
  }
  publish();
}

function ask() {
  const asked = event;
  if (!asked) return;
  event = null;
  publish();
  void asked.prompt()
    .then(() => asked.userChoice)
    .then(({ outcome }) => {
      if (outcome === 'dismissed') setMark('cerrada');
    })
    .catch(() => undefined);
}

// En Android la app y el navegador comparten lo guardado: así la pestaña sabe que ya está instalada.
if (standalone) setMark('instalada');
if (way === 'android') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    event = e as InstallPrompt;
    if (mark === 'instalada') setMark(null);
    else publish();
  });
  window.addEventListener('appinstalled', () => setMark('instalada'));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useInstall = (): Install => useSyncExternalStore(subscribe, () => current);
