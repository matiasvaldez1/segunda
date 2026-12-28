import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import FechasScreen from '@/app/(tabs)/index';
import PlanesScreen from '@/app/(tabs)/planes';
import FechaScreen from '@/app/fecha/[id]';
import { ConfirmProvider, ToastProvider } from '@/components';
import { agendaGigs } from '@/data/gigs';
import { addDays, dayKey, DAY } from '@/lib/dates';
import { StoreProvider } from '@/store';
import type { Store } from '@/store/store';
import { draft, gigId, NOW, profile, search, setup } from '@/__tests__/helpers';
import { daysFrom, monthsOf, nextDay, selectVisibleAgenda, weekMonths, weeksFrom } from './agenda';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(),
}));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

const show = (store: Store, children: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <StoreProvider store={store}>
        <ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>,
  );

const showGig = (store: Store, id: string) => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id });
  return show(store, <FechaScreen />);
};

function submit(store: Store) {
  store.actions.updateDraft(draft());
  const result = store.actions.submitGig();
  if (result.status !== 'submitted') throw new Error(result.status);
  return result.gigId;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

describe('agenda', () => {
  test('la fecha propia pendiente aparece para su autor, pero no con un filtro', async () => {
    const store = await setup();
    const id = submit(store);
    const all = selectVisibleAgenda(store.getState(), NOW, null);
    expect(all.days.find((d) => d.key === dayKey(NOW + 3 * DAY))?.gigs.map((g) => g.id)).toContain(id);
    const filtered = selectVisibleAgenda(store.getState(), NOW, 'folk').days.flatMap((d) => d.gigs);
    expect(filtered.every((g) => g.genres.includes('folk'))).toBe(true);

    await show(store, <FechasScreen />);
    expect(screen.getByText('Pendiente')).toBeTruthy();
  });

  test('una aprobada no se repite', async () => {
    const store = await setup();
    const id = submit(store);
    store.actions.resolveSubmission(id, 'approved');
    const ids = selectVisibleAgenda(store.getState(), NOW, null).days.flatMap((d) => d.gigs.map((g) => g.id));
    expect(ids.filter((x) => x === id)).toHaveLength(1);
  });

  test('semanas completas desde hoy y meses visibles', () => {
    const today = dayKey(NOW);
    expect(weeksFrom(NOW, [])).toHaveLength(2);
    const weeks = weeksFrom(NOW, [{ key: addDays(today, 14), gigs: [] }]);
    expect(weeks.map((w) => w.length)).toEqual([7, 7, 7]);
    expect(weekMonths(weeks[0]!)).toBe('Diciembre y enero');
    expect(weekMonths(weeks[1]!)).toBe('Enero');
  });

  test('desde el día elegido, sin los otros días vacíos', () => {
    const gig = agendaGigs[0]!;
    const days = [
      { key: '2026-12-28', gigs: [gig] }, { key: '2026-12-29', gigs: [] },
      { key: '2026-12-30', gigs: [] }, { key: '2026-12-31', gigs: [gig] },
    ];
    expect(daysFrom(days, '2026-12-29').map((d) => d.key)).toEqual(['2026-12-29', '2026-12-31']);
  });

  test('salta al próximo día con fechas y a otro mes', async () => {
    const store = await setup();
    const { days } = selectVisibleAgenda(store.getState(), NOW, null);
    expect(nextDay(days, '2027-01-10')).toBe('2027-03-12');
    expect(nextDay(days, '2027-05-20')).toBeNull();
    expect(monthsOf(days).map((m) => [m.label, m.count, m.first])).toEqual([
      ['Diciembre de 2026', 2, '2026-12-31'], ['Enero de 2027', 7, '2027-01-02'],
      ['Marzo de 2027', 1, '2027-03-12'], ['Mayo de 2027', 1, '2027-05-20'],
    ]);

    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ir al jueves 31 de diciembre' }));
    expect(screen.getByRole('radio', { name: 'Jueves 31 de diciembre, 2 fechas', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('month-picker'));
    await fireEvent.press(screen.getByRole('radio', { name: /Mayo de 2027/ }));
    expect(screen.getByText('Jueves 20 de mayo')).toBeTruthy();
    expect(screen.queryByText('Wild Nothing')).toBeNull();
  });

  test('las flechas llevan la lista a esa semana, y si no hay fechas lo dice', async () => {
    await show(await setup(), <FechasScreen />);
    const next = () => fireEvent.press(screen.getByRole('button', { name: 'Semana siguiente' }));
    await next();
    expect(screen.getByRole('radio', { name: /^Jueves 7 de enero/, checked: true })).toBeTruthy();
    expect(screen.queryByText('Wild Nothing')).toBeNull();
    await next();
    expect(screen.getByText('Lunes 11 de enero')).toBeTruthy();
    expect(screen.getByText('No hay fechas esta semana.')).toBeTruthy();
    expect(screen.getByTestId('next-day')).toBeTruthy();
  });

  test('con filtro y nada más adelante ofrece la última fecha anterior', async () => {
    const store = await setup();
    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByTestId('month-picker'));
    await fireEvent.press(screen.getByRole('radio', { name: /Mayo de 2027/ }));
    await fireEvent.press(screen.getByTestId('genre-filter'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Folk · 1 fecha' }));
    expect(screen.getByText('Quitar filtro')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ir al domingo 10 de enero' }));
    expect(screen.getByTestId('gig-feli-colina-2027-01-10')).toBeTruthy();
  });

  test('cuando pasó todo lo dice, y avisa si los datos son viejos', async () => {
    const store = await setup();
    jest.setSystemTime(NOW + 10 * DAY);
    const old = await show(store, <FechasScreen />);
    expect(screen.getByText(/^Agenda leída el 26 de diciembre/)).toBeTruthy();
    await old.unmount();
    jest.setSystemTime(Date.parse('2027-06-01T12:00:00-03:00'));
    await show(store, <FechasScreen />);
    expect(screen.getByText('Ya pasaron todas las fechas')).toBeTruthy();
    expect(screen.getByText(/jueves 20 de mayo/)).toBeTruthy();
  });

  test('sin resultados con filtro se puede volver atrás', async () => {
    const store = await setup();
    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByTestId('genre-filter'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Punk · 2 fechas' }));
    await act(async () => store.actions.setNetwork('empty'));
    expect(screen.getByText('No hay fechas de punk')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar filtro' }));
    expect(screen.getByText('Todavía no hay fechas')).toBeTruthy();
  });

  test('el filtro dice cuántas fechas hay de cada género y cuál está puesto', async () => {
    const store = await setup();
    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Género musical: todos' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Folk · 1 fecha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Género musical: Folk' }));
    expect(screen.getByRole('radio', { name: 'Shoegaze · 2 fechas' })).toBeTruthy();
    expect(screen.getByText(/La gente que busca es simulada/)).toBeTruthy();
  });

  test('con lector de pantalla la hoja se cierra sin elegir', async () => {
    const store = await setup();
    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByTestId('genre-filter'));
    const handle = screen.getAllByRole('button', { name: 'Cerrar' }).find((node) => node.props.onAccessibilityTap)!;
    await fireEvent(handle, 'accessibilityTap');
    expect(screen.queryByRole('radio', { name: 'Todos' })).toBeNull();
  });

  test('reintentar muestra la carga y después las fechas', async () => {
    const store = await setup();
    store.actions.setNetwork('error');
    await show(store, <FechasScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByTestId('agenda-loading')).toBeTruthy();
    await act(async () => void jest.advanceTimersByTime(700));
    expect(screen.queryByTestId('agenda-loading')).toBeNull();
    expect(screen.getByTestId(`gig-${gigId()}`)).toBeTruthy();
  });
});

describe('detalle', () => {
  test('grupo por defecto y busca con lo elegido', async () => {
    const store = await setup();
    await showGig(store, gigId());
    expect(screen.getByRole('radio', { name: /En grupo/, checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mode-one'));
    await fireEvent.press(screen.getByRole('button', { name: 'Busco segunda' }));
    expect(store.getState().plans).toMatchObject([{ gigId: gigId(), mode: 'one' }]);
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/buscar/[id]' }));
    expect(screen.queryByRole('button', { name: 'Busco segunda' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver búsqueda' })).toBeTruthy();
  });

  test('junto al botón dice con quién se busca, y sin conexión lo avisa antes', async () => {
    const store = await setup();
    await showGig(store, gigId());
    expect(screen.getByText('Vas a buscar en grupo.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mode-one'));
    expect(screen.getByText('Vas a buscar con una persona.')).toBeTruthy();
    await act(async () => store.actions.setNetwork('offline'));
    expect(screen.getByTestId('search-summary')).toHaveTextContent(/^Sin conexión\./);
    await act(async () => store.actions.setNetwork('normal'));
    await act(async () => void search(store));
    expect(screen.queryByTestId('search-summary')).toBeNull();
  });

  test('muestra la fuente, y lo que falta no aparece', async () => {
    const store = await setup();
    const url = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const first = await showGig(store, gigId());
    expect(screen.getByText('Mayores de 18')).toBeTruthy();
    expect(screen.getByText('Precio en venti.live')).toBeTruthy();
    expect(screen.getByText(/Datos de nicetoclub\.com, leídos el 26 de diciembre.*, y de la ficha en venti\.live\./)).toBeTruthy();
    expect(screen.queryByText(/Desde \$/)).toBeNull();
    expect(screen.getByText(/confirmá en la página/)).toBeTruthy();
    expect(screen.getByText(/Es simulado/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gig-source'));
    expect(url).toHaveBeenCalledWith('https://nicetoclub.com/agenda/');
    await first.unmount();
    await showGig(store, 'feli-colina-2027-01-10');
    expect(screen.getByText('livepass.com.ar · Desde $25.760 con cargo')).toBeTruthy();
    expect(screen.queryByText(/Mayores de/)).toBeNull();
    expect(screen.queryByTestId('gig-source')).toBeNull();
  });

  test('sin perfil no busca y pide el alta', async () => {
    const store = await setup({ withProfile: false });
    await showGig(store, gigId());
    await fireEvent.press(screen.getByTestId('mode-one'));
    await fireEvent.press(screen.getByRole('button', { name: 'Busco segunda' }));
    expect(store.getState().plans).toHaveLength(0);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/onboarding', params: { next: `/buscar/${gigId()}?mode=one` } });
  });

  test('respeta la preferencia de ir de a dos', async () => {
    const store = await setup();
    store.actions.saveProfile({ ...profile, preferences: { ...profile.preferences, mode: 'one' } });
    await showGig(store, gigId());
    expect(screen.getByRole('radio', { name: /Con una persona/, checked: true })).toBeTruthy();
  });

  test('cancelada: lleva al plan y después no deja buscar de nuevo', async () => {
    const store = await setup();
    const id = gigId();
    const planId = search(store);
    await showGig(store, id);
    await act(async () => store.actions.changeGig(id, 'cancelled'));
    expect(screen.getByText('Se canceló la fecha')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver plan' }));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/plan/[id]' }));
    await act(async () => store.actions.cancelSearch(planId));
    expect(screen.queryByTestId('gig-action')).toBeNull();
  });

  test.each(['pending', 'rejected'] as const)('una propia %s que ya pasó no promete nada', async (status) => {
    const store = await setup();
    const id = submit(store);
    if (status === 'rejected') store.actions.resolveSubmission(id, 'rejected');
    jest.setSystemTime(NOW + 5 * DAY);
    const view = await showGig(store, id);
    expect(screen.getByText('Esta fecha ya pasó')).toBeTruthy();
    expect(screen.getByText(status === 'pending' ? 'No se llegó a revisar.' : 'No se aprobó.')).toBeTruthy();
    expect(screen.queryByText(/empezamos a buscarte/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Corregir' })).toBeNull();
    await view.unmount();
    await show(store, <PlanesScreen />);
    expect(screen.queryByText('Fechas que sumaste')).toBeNull();
    expect(screen.getByText('Anteriores')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ya pasó, no se/ })).toBeTruthy();
  });

  test('una propia aprobada sigue en Mis planes sin búsqueda, y no se repite', async () => {
    const store = await setup();
    const id = submit(store);
    store.actions.resolveSubmission(id, 'approved');
    const view = await show(store, <PlanesScreen />);
    expect(screen.queryByText('Fechas que sumaste')).toBeNull();
    await act(async () => void store.actions.cancelSearch(store.getState().plans[0]!.id));
    expect(screen.getByText('Fechas que sumaste')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Aprobada\. Ver fecha$/ })).toBeTruthy();
    await act(async () => store.actions.toggleSaved(id));
    expect(screen.queryByText('Fechas que sumaste')).toBeNull();
    await act(async () => store.actions.toggleSaved(id));
    await act(async () => store.actions.changeGig(id, 'cancelled'));
    expect(screen.getByRole('button', { name: /Se canceló\. Ver fecha$/ })).toBeTruthy();
    await view.unmount();
    const ids = selectVisibleAgenda(store.getState(), NOW, null).days.flatMap((d) => d.gigs.map((g) => g.id));
    expect(ids.filter((x) => x === id)).toHaveLength(1);
  });

  test('una aprobada sin gente que ya empezó va a Anteriores', async () => {
    const store = await setup();
    const id = submit(store);
    const { startsAt } = store.getState().ownGigs[0]!;
    jest.setSystemTime(startsAt - 1000);
    store.actions.resolveSubmission(id, 'approved');
    store.actions.cancelSearch(store.getState().plans[0]!.id);
    jest.setSystemTime(startsAt + 1000);
    await show(store, <PlanesScreen />);
    expect(screen.getByText('Anteriores')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ya empezó$/ })).toBeTruthy();
  });

  test('una pendiente que recién empezó no figura como pasada', async () => {
    const store = await setup();
    submit(store);
    jest.setSystemTime(store.getState().ownGigs[0]!.startsAt + 1000);
    await show(store, <PlanesScreen />);
    expect(screen.getByRole('button', { name: /Ya empezó, no se llegó a revisar$/ })).toBeTruthy();
  });

  test('una pendiente se borra con confirmación', async () => {
    const store = await setup();
    const id = submit(store);
    await showGig(store, id);
    expect(screen.getByRole('button', { name: 'Corregir' })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gig-withdraw'));
    expect(screen.getByText('¿Borrar esta fecha?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-cancel'));
    await act(async () => void jest.advanceTimersByTime(700));
    expect(store.getState().ownGigs).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('gig-withdraw'));
    await fireEvent.press(screen.getByTestId('confirm-accept'));
    await act(async () => void jest.advanceTimersByTime(700));
    expect(store.getState().ownGigs).toHaveLength(0);
    expect(router.back).toHaveBeenCalled();
  });

  test('empezada, pasada o pendiente: no se puede buscar', async () => {
    const store = await setup();
    const id = gigId();
    const pending = submit(store);
    const startsAt = agendaGigs.find((g) => g.id === id)!.startsAt;
    const pendingView = await showGig(store, pending);
    expect(screen.queryByTestId('gig-action')).toBeNull();
    expect(screen.queryByTestId('gig-save')).toBeNull();
    await pendingView.unmount();

    jest.setSystemTime(startsAt + 1000);
    const started = await showGig(store, id);
    expect(screen.getByText('Ya empezó')).toBeTruthy();
    expect(screen.queryByTestId('gig-action')).toBeNull();
    await started.unmount();

    jest.setSystemTime(startsAt + DAY);
    await showGig(store, id);
    expect(screen.getByText('Esta fecha ya pasó')).toBeTruthy();
    expect(screen.queryByTestId('gig-action')).toBeNull();
  });
});
