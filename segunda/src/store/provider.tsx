import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState as NativeAppState } from 'react-native';

import { deviceConnection } from './connection';
import { appStorage } from './storage';
import { createStore, type Actions, type Startup, type Store } from './store';
import type { AppState } from './types';

const StoreContext = createContext<Store | null>(null);

let appStore: Store | null = null;
const getAppStore = () => (appStore ??= createStore({ storage: appStorage, connection: deviceConnection }));

/** Para cuando la app se cayó y ya no hay StoreProvider. `false` si quedó algo sin guardar. */
export const flushAppStore = async (): Promise<boolean> => appStore?.flush() ?? true;

export function StoreProvider({ children, store }: { children: ReactNode; store?: Store }) {
  const [current] = useState(() => store ?? getAppStore());

  useEffect(() => {
    void current.hydrate();
    const subscription = NativeAppState.addEventListener('change', (status) => {
      if (status === 'active') current.tick();
      else void current.flush();
    });
    const minute = setInterval(current.tick, 60_000);
    return () => {
      subscription.remove();
      clearInterval(minute);
    };
  }, [current]);

  return <StoreContext value={current}>{children}</StoreContext>;
}

function useStoreInstance(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('Falta StoreProvider');
  return store;
}

export function useAppState(): AppState {
  const store = useStoreInstance();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

/** El selector puede devolver objetos nuevos en cada llamada. */
export function useStore<T>(selector: (state: AppState) => T): T {
  return selector(useAppState());
}

export function useActions(): Actions {
  return useStoreInstance().actions;
}

/** El estado del momento, para seguir después de una espera como la de useConfirm. */
export function useGetState(): () => AppState {
  return useStoreInstance().getState;
}

/** Guarda en el momento, sin esperar la demora. `false` si no se pudo. */
export function useFlush(): () => Promise<boolean> {
  return useStoreInstance().flush;
}

export function useStartup(): { status: Startup; retry: () => void; acknowledge: () => void } {
  const store = useStoreInstance();
  const status = useSyncExternalStore(store.subscribe, store.getStartup, store.getStartup);
  return { status, retry: () => void store.hydrate(), acknowledge: store.acknowledgeRecovery };
}

/** El estado de inicio del momento, para mirarlo después de una espera. */
export function useGetStartup(): () => Startup {
  return useStoreInstance().getStartup;
}

/** Hora actual, actualizada cada 30 segundos y al volver a la app. */
export function useNow(): number {
  const { now } = useStoreInstance();
  const [value, setValue] = useState(now);
  useEffect(() => {
    const update = () => setValue(now());
    const timer = setInterval(update, 30_000);
    const subscription = NativeAppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [now]);
  return value;
}
