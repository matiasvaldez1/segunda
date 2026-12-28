import { render, screen } from '@testing-library/react-native';

import { Logo } from '@/components';
import { monogram, wordmark } from '@/components/logo-paths';

test('el logo se anuncia como título aunque sea un dibujo', async () => {
  await render(<Logo />);
  expect(screen.getByRole('header', { name: 'Segunda' })).toBeOnTheScreen();
});

test.each([['palabra', wordmark], ['inicial', monogram]])('el punto entra entero en el recuadro de la %s', (_, { viewBox, width, height, dot }) => {
  const [left, top, boxWidth, boxHeight] = viewBox.split(' ').map(Number) as [number, number, number, number];
  expect([boxWidth, boxHeight]).toEqual([width, height]);
  expect(dot.cx + dot.r).toBeLessThanOrEqual(left + width);
  expect(dot.cy + dot.r).toBeLessThanOrEqual(top + height);
});
