import type { Connection } from './connection';

export const deviceConnection: Connection = {
  isCut: () => navigator.onLine === false,
  subscribe(listener) {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);
    return () => {
      window.removeEventListener('online', listener);
      window.removeEventListener('offline', listener);
    };
  },
};
