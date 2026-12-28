export type TapPoint = { pageX?: number; pageY?: number } | undefined;

const REPEAT_MS = 500;
const NEAR = 40;
let last = { at: 0, x: 0, y: 0 };

/**
 * El segundo toque de un doble toque puede caer en un botón que recién aparece en el mismo lugar.
 * Devuelve false en ese caso. `shownAt` es cuándo apareció el botón.
 */
export function acceptTap(point: TapPoint, shownAt: number, now = Date.now()): boolean {
  // Sin posición: teclado o lector de pantalla.
  if (!point?.pageX || !point.pageY) return true;
  const near = Math.hypot(point.pageX - last.x, point.pageY - last.y) < NEAR;
  if (near && shownAt >= last.at && now - last.at >= 0 && now - last.at < REPEAT_MS) return false;
  last = { at: now, x: point.pageX, y: point.pageY };
  return true;
}
