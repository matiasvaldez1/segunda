import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { Button } from '@/components';

const last = jest.fn();

function Steps() {
  const [step, setStep] = useState(0);
  return <Button key={step} label={step === 0 ? 'Seguir' : 'Crear perfil'} onPress={step === 0 ? () => setStep(1) : last} />;
}

const at = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });
const tap = (name: string, x = 200, y = 780) => fireEvent.press(screen.getByRole('button', { name }), at(x, y));

beforeEach(() => {
  jest.useFakeTimers({ now: Date.now() + 60_000 });
  last.mockClear();
});
afterEach(() => jest.useRealTimers());

test.each([90, 250])('un segundo toque a los %i ms no acciona el botón que apareció en el mismo lugar', async (ms) => {
  await render(<Steps />);
  await tap('Seguir');
  jest.advanceTimersByTime(ms);
  await tap('Crear perfil');
  expect(last).not.toHaveBeenCalled();
  jest.advanceTimersByTime(600);
  await tap('Crear perfil');
  expect(last).toHaveBeenCalledTimes(1);
});

test('un toque rápido en otro lugar sí vale', async () => {
  await render(<Steps />);
  await tap('Seguir');
  jest.advanceTimersByTime(100);
  await tap('Crear perfil', 200, 500);
  expect(last).toHaveBeenCalledTimes(1);
});
