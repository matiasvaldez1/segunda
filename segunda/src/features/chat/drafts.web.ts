import type { AppState, Chat } from '@/store';
import { draftKey } from './draft-key';

const PREFIX = 'segunda:mensaje:';
const BLOCKED = 'segunda:bloqueos';
const drafts = new Map<string, string>();
const listeners = new Set<() => void>();

export function subscribeDrafts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** En web también queda en la pestaña, para no perder lo escrito si la página se recarga. */
export function readDraft(key: string): string {
  try {
    return drafts.get(key) ?? sessionStorage.getItem(PREFIX + key) ?? '';
  } catch {
    return '';
  }
}

export function keepDraft(key: string, text: string) {
  drafts.set(key, text);
  try {
    if (text) sessionStorage.setItem(PREFIX + key, text);
    else sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Sin permiso para guardar, dura mientras la página esté abierta.
  }
  listeners.forEach((listener) => listener());
}

/** Los bloqueos que ya vio esta pestaña, para notar al recargar los que se hicieron en otra. */
export function readBlocked(): string[] | null {
  try {
    return JSON.parse(sessionStorage.getItem(BLOCKED) ?? 'null') as string[] | null;
  } catch {
    return null;
  }
}

export function keepBlocked(blockedIds: string[]): void {
  try {
    sessionStorage.setItem(BLOCKED, JSON.stringify(blockedIds));
  } catch {
    // Sin permiso para guardar, tampoco quedó lo escrito.
  }
}

/** Un chat en pausa puede seguir, salvo que haya quedado así por un bloqueo. */
function isCurrent(chat: Chat, { plans, blockedIds }: AppState): boolean {
  if (chat.status !== 'paused') return chat.status === 'open';
  const past = plans.find((plan) => plan.id === chat.planId)?.pastPersonIds ?? [];
  return !past.some((id) => blockedIds.includes(id));
}

/** Borra lo escrito para chats que se cerraron, se archivaron o ya no existen. */
export function pruneDrafts(state: AppState): void {
  const keep = new Set(state.chats.filter((chat) => isCurrent(chat, state)).map(draftKey));
  for (const key of drafts.keys()) if (!keep.has(key)) drafts.delete(key);
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(PREFIX) && !keep.has(key.slice(PREFIX.length))) sessionStorage.removeItem(key);
    }
  } catch {
    // Sin permiso para guardar, no quedó nada.
  }
}
