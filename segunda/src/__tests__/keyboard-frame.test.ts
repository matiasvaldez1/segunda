import { isTight, keyboardFrame, type Viewport } from '@/components/keyboard-frame';

const phone: Viewport = { full: 844, height: 844, scale: 1, pageTop: 0, editing: true };
const open = { ...phone, height: 508 };

describe('teclado en la web', () => {
  it('sin teclado o sin un campo enfocado no toca la página', () => {
    expect(keyboardFrame(phone, null)).toBeNull();
    expect(keyboardFrame({ ...open, editing: false }, null)).toBeNull();
  });

  it('ocupa lo que queda a la vista y sigue a la página corrida', () => {
    expect(keyboardFrame(open, null)).toEqual({ top: 0, height: 508 });
    expect(keyboardFrame({ ...open, pageTop: 140 }, null)).toEqual({ top: 140, height: 508 });
  });

  it('el rebote no lo saca de la página', () => {
    expect(keyboardFrame({ ...open, pageTop: -30 }, null)?.top).toBe(0);
    expect(keyboardFrame({ ...open, pageTop: 400 }, null)?.top).toBe(336);
  });

  it('no confunde las barras del navegador ni el zoom con un teclado', () => {
    expect(keyboardFrame({ ...phone, height: 844 - 85 }, null)).toBeNull();
    expect(keyboardFrame({ ...phone, height: 422, scale: 2, pageTop: 200 }, null)).toBeNull();
  });

  it('acostado avisa que no entra todo, y en vertical no', () => {
    expect(isTight(null)).toBe(false);
    expect(isTight(keyboardFrame({ ...phone, full: 342, height: 132 }, null))).toBe(true);
    expect(isTight(keyboardFrame(open, null))).toBe(false);
    expect(isTight(keyboardFrame({ ...phone, full: 568, height: 278 }, null))).toBe(false);
  });

  it('con zoom y teclado conserva el lugar que tenía', () => {
    expect(keyboardFrame({ ...open, height: 254, scale: 2, pageTop: 220 }, { top: 60, height: 508 })).toEqual({ top: 60, height: 508 });
  });
});
