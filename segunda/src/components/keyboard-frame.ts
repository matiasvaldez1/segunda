/** Lo que el teclado del teléfono le saca a la página. Las barras del navegador ocupan menos que esto. */
const MIN_KEYBOARD = 120;
const ZOOMED = 1.02;
/** Con menos alto no entran a la vez el encabezado, un campo con su título y el pie. */
const ROOMY = 260;

export type Viewport = {
  /** Alto de la página, sin contar el teclado */
  full: number;
  /** De `visualViewport` */
  height: number;
  scale: number;
  /** Cuánto corrió Safari la página, sumando el scroll del documento */
  pageTop: number;
  editing: boolean;
};

export type Frame = { top: number; height: number };

export const isZoomed = (scale: number) => scale > ZOOMED;

/** Queda tan poco alto que solo entra lo que se escribe, como con el teléfono acostado. */
export const isTight = (frame: Frame | null) => frame !== null && frame.height < ROOMY;

/** La parte de la página que queda a la vista con el teclado abierto, o `null` si está cerrado. */
export function keyboardFrame({ full, height, scale, pageTop, editing }: Viewport, previous: Frame | null): Frame | null {
  // Al agrandar con los dedos, height se achica y scale crece lo mismo.
  const visible = height * scale;
  if (!editing || full - visible < MIN_KEYBOARD) return null;
  const top = isZoomed(scale) ? previous?.top ?? 0 : pageTop;
  return { top: Math.min(Math.max(top, 0), full - visible), height: visible };
}
