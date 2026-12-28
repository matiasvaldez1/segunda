import { useEffect, useLayoutEffect, useSyncExternalStore, type ComponentRef, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Keyboard, ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { isTight, isZoomed, keyboardFrame, type Frame } from './keyboard-frame';

const FIELD = 'textarea, [contenteditable="true"], input:not([type=button], [type=checkbox], [type=file], [type=radio], [type=range], [type=submit])';
// Al tocar otro campo hay un instante sin foco, y un botón del pie no puede moverse antes de recibir el toque.
const LEAVE_MS = 120;
const FIELD_MARGIN = 40;

let frame: Frame | null = null;
let editing = false;
let leaving: ReturnType<typeof setTimeout> | null = null;
let closed = { width: 0, height: 0 };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const focusedField = () => {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.matches(FIELD) ? active : null;
};

/** El cuerpo de la página ocupa solo lo visible. Con `transform`, las hojas, que son fijas, también quedan adentro. */
function place(next: Frame | null) {
  const { style } = document.body;
  document.body.toggleAttribute('data-apretado', isTight(next));
  style.height = next ? `${next.height}px` : '';
  style.transform = next ? `translateY(${next.top}px)` : '';
}

function reveal() {
  const field = focusedField();
  let view = field?.parentElement ?? null;
  while (view && !(/auto|scroll/.test(getComputedStyle(view).overflowY) && view.scrollHeight > view.clientHeight)) view = view.parentElement;
  if (!field || !view || view === document.body) return;
  const box = field.getBoundingClientRect();
  const limits = view.getBoundingClientRect();
  const margin = Math.min(FIELD_MARGIN, Math.max(0, (limits.height - box.height) / 2));
  const above = box.top - margin - limits.top;
  const below = box.bottom + margin - limits.bottom;
  if (above < 0) view.scrollTop += above;
  else if (below > 0) view.scrollTop += Math.min(above, below);
}

function update() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const { height, scale } = viewport;
  const pageTop = window.scrollY + viewport.offsetTop;
  const width = Math.round(viewport.width * scale);
  if (!leaving) editing = focusedField() !== null;
  if (!editing) closed = { width, height: height * scale };

  const layout = document.documentElement.clientHeight;
  const next = keyboardFrame({ full: closed.width === width ? Math.max(layout, closed.height) : layout, height, scale, pageTop, editing }, frame);
  const resized = next?.height !== frame?.height;
  if (resized || next?.top !== frame?.top) {
    place(next);
    frame = next;
  }
  if (!next && !editing && pageTop > 0 && !isZoomed(scale)) window.scrollTo(0, 0);
  if (!resized) return;
  listeners.forEach((listener) => listener());
  if (next) requestAnimationFrame(reveal);
}

function stay() {
  if (leaving) clearTimeout(leaving);
  leaving = null;
}

function onFocusIn() {
  if (!focusedField()) return;
  stay();
  update();
  if (frame) requestAnimationFrame(reveal);
}

/** Escribir puede sumar sugerencias o errores arriba del campo y empujarlo. */
function onInput() {
  if (frame) requestAnimationFrame(reveal);
}

function onFocusOut() {
  stay();
  leaving = setTimeout(() => {
    leaving = null;
    update();
  }, LEAVE_MS);
}

export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, () => frame !== null, () => false);
}

/** Con el teclado abierto casi no queda alto: encabezado, avisos y botones del pie le dejan el lugar al campo. */
export function useKeyboardTight(): boolean {
  return useSyncExternalStore(subscribe, () => isTight(frame), () => false);
}

const safeTop = () => {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;padding-top:env(safe-area-inset-top)';
  document.body.append(probe);
  const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return Math.max(0, inset - (document.getElementById('root')?.offsetTop ?? 0));
};

export function KeyboardProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const open = useKeyboardOpen();

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('scroll', update);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('input', onInput);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('scroll', update);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('input', onInput);
      stay();
    };
  }, []);

  useLayoutEffect(() => {
    if (open) reveal();
  }, [open]);

  // El teclado ya cubre el margen de abajo. El de arriba se mide de nuevo porque la página pudo correrse.
  return (
    <SafeAreaInsetsContext value={open ? { ...insets, top: safeTop(), bottom: 0 } : insets}>
      {children}
    </SafeAreaInsetsContext>
  );
}

export type KeyboardScrollProps = ScrollViewProps & { footerHeight?: number; scrollRef?: Ref<ComponentRef<typeof ScrollView>> };

export function KeyboardScroll({ footerHeight: _, scrollRef, ...props }: KeyboardScrollProps) {
  return <ScrollView ref={scrollRef} {...props} />;
}

export function KeyboardFooter({ children }: { children: ReactNode; inset: number }) {
  return children;
}

export function KeyboardFill({ children }: { children: ReactNode; inset: number }) {
  return <View style={{ flex: 1 }}>{children}</View>;
}

const keepFocus = { onMouseDown: (e: MouseEvent) => e.preventDefault() } as object;

/**
 * Tocar lo de adentro no le saca el foco al campo, así el teclado sigue abierto.
 * En WebKit un botón apagado se queda con el toque sin avisar: con `disabled` lo recibe una capa de encima.
 */
export function KeyboardKeep({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  return (
    <View {...keepFocus}>
      {children}
      {disabled ? <View style={{ position: 'absolute', inset: 0 }} /> : null}
    </View>
  );
}

const dismissOnDrag = { onTouchMove: () => Keyboard.dismiss() };

/** `keyboardDismissMode="on-drag"` en web cierra el teclado con cualquier scroll, también cuando la lista se acorta al escribir. */
export function KeyboardDragArea({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1 }} {...dismissOnDrag}>{children}</View>;
}
