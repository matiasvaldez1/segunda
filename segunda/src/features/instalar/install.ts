import type { InstallWay } from './way';

export type Install = {
  way: InstallWay | null;
  /** Si conviene ofrecerlo sin que lo pidan: no se cerró antes */
  offered: boolean;
  dismiss: () => void;
  /** Aviso propio del navegador, si está disponible */
  prompt: (() => void) | null;
};

/** Agregar al inicio es solo de la web. */
export const useInstall = (): Install => ({ way: null, offered: false, dismiss: () => undefined, prompt: null });
