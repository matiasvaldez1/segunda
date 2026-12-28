import type { AppState } from '@/store';

/** Lo escrito sin enviar en cada chat, mientras la app está abierta. */
const drafts = new Map<string, string>();
const listeners = new Set<() => void>();

export function subscribeDrafts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const readDraft = (key: string) => drafts.get(key) ?? '';

export function keepDraft(key: string, text: string) {
  if (text) drafts.set(key, text);
  else drafts.delete(key);
  listeners.forEach((listener) => listener());
}

/** Solo hace falta en web: acá lo escrito no sobrevive a cerrar la app. */
export const readBlocked = (): string[] | null => null;
export const keepBlocked = (_blockedIds: string[]): void => undefined;

/** Solo hace falta en web, donde queda guardado en la pestaña. */
export const pruneDrafts = (_state: AppState): void => undefined;
