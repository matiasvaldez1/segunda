import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '@/components/button';
import { OptionRow } from '@/components/rows';
import { nextHref, parseReportTarget, routes } from '@/lib/routes';

test('un botón deshabilitado o cargando no responde', async () => {
  const onPress = jest.fn();
  await render(
    <>
      <Button label="Uno" onPress={onPress} />
      <Button label="Dos" onPress={onPress} disabled />
      <Button label="Tres" onPress={onPress} loading />
    </>,
  );
  for (const name of ['Uno', 'Dos', 'Tres']) await fireEvent.press(screen.getByRole('button', { name }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('las opciones anuncian si están marcadas', async () => {
  await render(<OptionRow label="En grupo" hint="De 3 a 6 personas." selected onPress={jest.fn()} />);
  expect(screen.getByRole('radio', { checked: true })).toBeTruthy();
});

test('rutas', () => {
  expect(routes.onboarding(routes.buscar('fin-2026-12-30'))).toEqual({
    pathname: '/onboarding', params: { next: '/buscar/fin-2026-12-30' },
  });
  expect(nextHref('/sumar')).toBe('/sumar');
  expect(nextHref('//otro.sitio')).toBe('/');
  expect(nextHref('https://otro.sitio')).toBe('/');
  expect(parseReportTarget({ kind: 'person', personId: 'p', planId: 'x' })).toMatchObject({ kind: 'person', personId: 'p' });
  expect(parseReportTarget({ kind: 'person' })).toBeNull();
});
