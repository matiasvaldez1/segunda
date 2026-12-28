import { useCallback, useLayoutEffect, useRef } from 'react';

const inSheet = (node: Element | null) => Boolean(node?.closest('[aria-modal]'));

/**
 * Mientras se desvanece, el Modal de react-native-web todavía retiene el foco y al final lo devuelve a lo que lo abrió,
 * aunque la persona ya haya tocado un campo: se le cerraría el teclado y perdería lo que escribe.
 */
function releaseFocus(opener: HTMLElement) {
  const free = (event: FocusEvent) => {
    if (event.target instanceof Element && !inSheet(event.target)) event.stopImmediatePropagation();
  };
  window.addEventListener('focus', free, true);
  opener.focus = (options) => {
    const active = document.activeElement;
    if (!active || active === document.body || inSheet(active)) HTMLElement.prototype.focus.call(opener, options);
  };
  return () => {
    window.removeEventListener('focus', free, true);
    delete (opener as Partial<HTMLElement>).focus;
  };
}

/** Devuelve lo que hay que llamar cuando la hoja terminó de cerrarse. */
export function useSheetFocus(visible: boolean): (() => void) | undefined {
  const opener = useRef<HTMLElement | null>(null);
  const finish = useRef<(() => void) | null>(null);

  const done = useCallback(() => {
    finish.current?.();
    finish.current = null;
  }, []);

  useLayoutEffect(() => {
    if (visible) {
      done();
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
    } else if (opener.current) {
      finish.current = releaseFocus(opener.current);
      opener.current = null;
    }
  }, [done, visible]);

  // Si la pantalla se va antes, el Modal no avisa y devuelve el foco apenas después.
  useLayoutEffect(() => () => {
    setTimeout(done, 100);
  }, [done]);

  return done;
}
