import { useEffect, useSyncExternalStore } from 'react';

let count = 0;
const listeners = new Set<() => void>();
const add = (by: number) => {
  count += by;
  listeners.forEach((listener) => listener());
};

/** Declara que la pantalla tiene algo escrito que se perdería al recargar. */
export function useUnsaved(unsaved: boolean): void {
  useEffect(() => {
    if (!unsaved) return;
    add(1);
    return () => add(-1);
  }, [unsaved]);
}

export const hasUnsaved = () => count > 0;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useHasUnsaved = () => useSyncExternalStore(subscribe, hasUnsaved);
