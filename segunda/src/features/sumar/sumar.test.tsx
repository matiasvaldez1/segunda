import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { draft, gigId, setup } from '@/__tests__/helpers';
import SumarScreen from '@/app/sumar/index';
import { ConfirmProvider, ToastProvider, VenueMap } from '@/components';
import { KeyboardFill, KeyboardFooter } from '@/components/keyboard';
import { agendaGigs } from '@/data/gigs';
import { coverOptions } from '@/data/covers';
import { distanceMeters, isInCaba, searchVenues, similarVenues, venuesForPin, venues } from '@/data/venues';
import { DAY, addDays, dayKey, instant } from '@/lib/dates';
import { pickFlyer } from '@/lib/flyer';
import { selectGig, StoreProvider, validateSubmission } from '@/store';
import type { Store } from '@/store/store';
import { getMediaLibraryPermissionsAsync } from 'expo-image-picker';
import { normalizeTicketUrl } from '@/lib/ticket-url';
import type { SubmissionDraft } from '@/data/types';
import { hasContent } from './draft';
import { fromVenue, maybeHome, movePin, toVenue, validatePlace } from './place';
import { PlaceList } from './place-list';
import { PlaceMap } from './place-map';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true), dismissTo: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ nombre: 'Sala Sur' })),
  usePreventRemove: jest.fn(),
}));
jest.mock('@/components/venue-map', () => ({ VenueMap: jest.fn(() => null) }));
jest.mock('@/components/keyboard', () => {
  const web = jest.requireActual('@/components/keyboard.web');
  return { ...web, KeyboardFill: jest.fn(web.KeyboardFill), KeyboardFooter: jest.fn(web.KeyboardFooter) };
});
jest.mock('@/lib/flyer', () => ({ pickFlyer: jest.fn() }));
jest.mock('expo-image-picker', () => ({ getMediaLibraryPermissionsAsync: jest.fn() }));

const show = (store: Store, children: ReactNode) =>
  render(
    <StoreProvider store={store}>
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </StoreProvider>,
  );

const valid = (patch: Partial<SubmissionDraft> = {}) => draft({ startsAt: Date.now() + 20 * DAY, ...patch });
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => jest.clearAllMocks());

describe('datos', () => {
  test('el enlace de entradas tiene que ser una página web', () => {
    expect(normalizeTicketUrl('entradas.com.ar/show')).toBe('https://entradas.com.ar/show');
    expect(normalizeTicketUrl('https://entradas.com')).toBe('https://entradas.com');
    for (const bad of ['javascript:alert(1)', 'http://localhost', 'https://banco.com@otro.com', 'dos palabras.com', 'hola']) {
      expect(normalizeTicketUrl(bad)).toBeNull();
    }
    expect(validateSubmission(valid(), Date.now())).toEqual({});
    const bad = validateSubmission(valid({ lineup: 'Seguinos en www.algo.com', ticketUrl: 'hola' }), Date.now());
    expect(Object.keys(bad)).toEqual(['lineup', 'ticketUrl']);
  });

  test('un nombre largo no se corta: avisa. Y necesita alguna letra o número', () => {
    const error = (patch: Partial<SubmissionDraft>) => validateSubmission(valid(patch), Date.now());
    expect(error({ name: 'a'.repeat(81) }).name).toBe('Usá hasta 80 caracteres.');
    expect(error({ lineup: 'a'.repeat(201) }).lineup).toBe('Usá hasta 200 caracteres.');
    // Al corregirla vuelve con un espacio después de cada coma.
    expect(error({ lineup: Array(100).fill('a').join(', ') })).toEqual({});
    for (const name of ['...', '!!!', '🎸🎸🎸']) {
      expect(error({ name }).name).toMatch(/letra o un número/);
      expect(error({ venue: { ...venues[0]!, id: 'pin-1', name } }).venue).toMatch(/letra o un número/);
      expect(validatePlace(named(name)).name).toMatch(/letra o un número/);
    }
    expect(error({ name: '107' })).toEqual({});
  });

  test('un borrador intacto no pide confirmar la salida', () => {
    const empty = draft({ imageUri: null, name: ' ', venue: null, startsAt: null });
    expect(hasContent(empty)).toBe(false);
    expect(hasContent({ ...empty, lineup: 'Una banda' })).toBe(true);
  });

  test('un punto nuevo pide nombre y no acepta casas ni lugares fuera de CABA', () => {
    const pin = movePin({ kind: 'none' }, { lat: -34.62, lng: -58.44 });
    expect(validatePlace(pin)).toHaveProperty('name');
    if (pin.kind !== 'pin') throw new Error('pin');
    expect(validatePlace({ ...pin, name: 'Mi casa' })).toHaveProperty('name');
    expect(validatePlace({ ...pin, name: 'Sala Sur', address: 'Bolívar 100 piso 3' })).toHaveProperty('address');
    expect(validatePlace({ ...pin, name: 'Sala Sur', pin: { lat: -34.9, lng: -57.9 } })).toHaveProperty('pin');
    const saved = toVenue({ ...pin, name: ' Sala Sur ' });
    expect(saved).toMatchObject({ name: 'Sala Sur', lat: -34.62 });
    expect(fromVenue(saved)).toEqual({ ...pin, name: 'Sala Sur' });
  });

  const named = (name: string, address = '') =>
    ({ kind: 'pin', pin: { lat: -34.62, lng: -58.44 }, name, address }) as const;

  test.each([
    'Mi depto', 'Mi patio', 'Mi living', 'en casa', 'Mi casita', 'Casa de mi novia', 'PH de Marta', 'Torre 2 UF 14',
    'Gorriti 4500 3B', 'Gorriti 4500 piso 3', 'Departamento 3',
  ])('no acepta como lugar "%s"', (name) => expect(validatePlace(named(name))).toHaveProperty('name'));

  test.each(['Casa de Marta', 'Lo de Juan', 'El Departamento', 'Terraza de Gorriti', 'Gorriti 4500'])(
    'pregunta si "%s" está abierto al público', (name) => {
      expect(validatePlace(named(name))).toEqual({});
      expect(maybeHome(named(name))).toBe(true);
    });

  test.each([...venues.map((v) => v.name), 'Living Bar', 'Casa del Sur Bar'].filter((n) => !/^Casa del/.test(n)))(
    'acepta "%s" sin preguntar', (name) => {
      expect(validatePlace(named(name))).toEqual({});
      expect(maybeHome(named(name))).toBe(false);
    });

  test('la dirección va sin piso ni departamento', () => {
    for (const unit of ['3B', 'PB A', 'piso 3', 'casa 2', 'UF 3', 'dto 3', '3ro B', '3° b', 'PH', 'tocar timbre']) {
      expect(validatePlace(named('Sala Sur', `Gorriti 4500 ${unit}`))).toHaveProperty('address');
    }
    for (const address of [...venues.map((v) => v.address), 'Av. 9 de Julio 1200', '25 de Mayo 300', 'Gorriti 4500']) {
      expect(validatePlace(named('Sala Sur', address))).toEqual({});
    }
  });

  test('tocar el marcador de una sala la elige; al lado se puede marcar otro lugar', () => {
    const [niceto] = venues;
    expect(movePin({ kind: 'none' }, niceto!)).toEqual({ kind: 'venue', venue: niceto });
    expect(movePin({ kind: 'none' }, { lat: niceto!.lat, lng: niceto!.lng - 0.0008 }).kind).toBe('pin');
  });
});

describe('formulario', () => {
  test('sin perfil lo pide antes de cargar datos', async () => {
    await show(await setup({ withProfile: false }), <SumarScreen />);
    await fireEvent.press(button('Crear perfil'));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/onboarding', params: { next: '/sumar' } });
  });

  test('marca cada obligatorio al enviar vacío', async () => {
    const store = await setup();
    await show(store, <SumarScreen />);
    expect(screen.getByText('También buscás segunda para ir')).toBeTruthy();
    expect(screen.getByText(/va esta portada/)).toBeTruthy();
    expect(screen.queryByText('Elegí el lugar.')).toBeNull();
    await fireEvent.press(screen.getByTestId('submit'));
    for (const text of ['Escribí el nombre de la fecha.', 'Elegí el lugar.', 'Elegí día y hora.']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(store.getState().ownGigs).toHaveLength(0);
  });

  test('distingue permiso bloqueado, imagen dañada y cancelar', async () => {
    const store = await setup();
    await show(store, <SumarScreen />);
    jest.mocked(pickFlyer).mockResolvedValue({ status: 'error' });
    jest.mocked(getMediaLibraryPermissionsAsync).mockResolvedValue({ status: 'denied' } as never);
    await fireEvent.press(screen.getByTestId('flyer'));
    expect(await screen.findByText(/no tiene acceso a tus fotos/)).toBeTruthy();
    expect(button('Abrir Ajustes')).toBeTruthy();
    jest.mocked(getMediaLibraryPermissionsAsync).mockResolvedValue({ status: 'granted' } as never);
    await fireEvent.press(screen.getByTestId('flyer'));
    expect(await screen.findByText(/No pudimos abrir esa imagen/)).toBeTruthy();
    jest.mocked(pickFlyer).mockResolvedValue({ status: 'cancelled' });
    await fireEvent.press(screen.getByTestId('flyer'));
    expect(await screen.findByText('Subir foto o flyer')).toBeTruthy();
    expect(screen.queryByText(/No pudimos abrir esa imagen/)).toBeNull();
    jest.mocked(pickFlyer).mockResolvedValue({ status: 'ok', uri: 'file:///flyer.jpg', ratio: 0.8 });
    await fireEvent.press(screen.getByTestId('flyer'));
    expect(await screen.findByText('Quitar')).toBeTruthy();
    expect(store.getState().draft).toMatchObject({ imageUri: 'file:///flyer.jpg', imageRatio: 0.8 });
    await fireEvent.press(button('Quitar'));
    expect(store.getState().draft).toMatchObject({ imageUri: null, imageRatio: null });
  });

  test('envía una sola vez y confirma', async () => {
    const store = await setup();
    store.actions.updateDraft(valid({ lineup: 'Uno, Dos', ticketUrl: 'www.entradas.com/uno' }));
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(0);
    expect(screen.getByText(/no se comparte ni la revisa nadie/)).toBeTruthy();
    expect(screen.getByText('Uno, Dos')).toBeTruthy();
    expect(screen.getByText('entradas.com')).toBeTruthy();
    const [gig] = store.getState().ownGigs;
    expect(gig).toMatchObject({
      status: 'pending', alsoSeeking: true, artists: ['Uno', 'Dos'], ticketUrl: 'https://www.entradas.com/uno',
    });
    await fireEvent.press(button('Ver la fecha'));
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/fecha/[id]', params: { id: gig!.id } });
  });

  test('sin conexión no envía ni pierde los datos', async () => {
    const store = await setup();
    store.actions.updateDraft(valid());
    store.actions.setNetwork('offline');
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByTestId('summary')).toHaveTextContent(/Sin conexión/);
    expect(store.getState().draft.name).toBe('Humedad Relativa');
    await act(async () => store.actions.setNetwork('normal'));
    expect(screen.queryByTestId('summary')).toBeNull();
  });

  test('una fecha repetida ofrece la que ya existe', async () => {
    const store = await setup();
    const gig = selectGig(store.getState(), gigId())!;
    store.actions.updateDraft(valid({ name: gig.name, venue: gig.venue, startsAt: gig.startsAt }));
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByText('Esta fecha ya está cargada')).toBeTruthy();
    expect(screen.queryByTestId('duplicate-distinct')).toBeNull();
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId('duplicate-join'));
    await act(async () => jest.advanceTimersByTime(500));
    jest.useRealTimers();
    expect(store.getState().ownGigs).toHaveLength(0);
    expect(store.getState().plans).toMatchObject([{ gigId: gig.id, status: 'searching' }]);
    expect(hasContent(store.getState().draft)).toBe(false);
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/buscar/[id]', params: { id: gig.id } });
  });

  test('buscar segunda en la repetida avisa si ya hay algo esa noche', async () => {
    const store = await setup();
    const gig = selectGig(store.getState(), gigId())!;
    const other = agendaGigs.find((g) => g.day === gig.day && g.id !== gig.id)!;
    store.actions.startSearch(other.id, 'group');
    store.actions.updateDraft(valid({ name: gig.name, venue: gig.venue, startsAt: gig.startsAt }));
    await show(store, <SumarScreen />);
    jest.useFakeTimers();
    const join = async (answer: 'confirm-cancel' | 'confirm-accept') => {
      await fireEvent.press(screen.getByTestId('submit'));
      await fireEvent.press(screen.getByTestId('duplicate-join'));
      await act(async () => jest.advanceTimersByTime(500));
      expect(screen.getByText('Ya tenés algo esa noche')).toBeTruthy();
      await fireEvent.press(screen.getByTestId(answer));
      await act(async () => jest.advanceTimersByTime(500));
    };
    await join('confirm-cancel');
    expect(store.getState().plans).toHaveLength(1);
    expect(store.getState().draft.name).toBe(gig.name);
    await join('confirm-accept');
    jest.useRealTimers();
    expect(store.getState().plans.map((p) => p.gigId)).toEqual([other.id, gig.id]);
  });

  test('abrir los lugares no marca error antes de enviar', async () => {
    await show(await setup(), <SumarScreen />);
    await fireEvent.press(screen.getByTestId('venue'));
    expect(router.push).toHaveBeenCalledWith('/sumar/lugar');
    expect(screen.queryByText('Elegí el lugar.')).toBeNull();
  });

  test('si la parecida ya empezó, no invita a buscar segunda', async () => {
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    jest.useFakeTimers({ now: gig.startsAt + 30 * 60_000, doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask'] });
    const store = await setup();
    store.actions.updateDraft(valid({ name: gig.name, venue: gig.venue, startsAt: gig.startsAt + 60 * 60_000 }));
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByText('Ya empezó: no se puede buscar segunda.')).toBeTruthy();
    expect(screen.queryByText(/buscá segunda ahí/)).toBeNull();
    expect(screen.queryByTestId('duplicate-join')).toBeNull();
    jest.useRealTimers();
  });

  test('un solo artista distinto del nombre se ve al enviar', async () => {
    const store = await setup();
    store.actions.updateDraft(valid({ name: 'Festival Raro', lineup: 'Las Ligas Menores' }));
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('submit'));
    expect(screen.getByText('Las Ligas Menores')).toBeTruthy();
  });

  test('con otra hora el calendario se pliega, y se puede volver a abrir', async () => {
    await show(await setup(), <SumarScreen />);
    await fireEvent.press(screen.getByTestId('date-time'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Mañana' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Otra' }));
    expect(screen.queryByRole('radio', { name: 'Mañana' })).toBeNull();
    expect(screen.getByTestId('use-date-time')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('change-day'));
    expect(screen.getByRole('radio', { name: 'Mañana', checked: true })).toBeTruthy();
  });

  test('sin imagen se envía con la portada que se ve', async () => {
    const store = await setup();
    store.actions.updateDraft(valid({ imageUri: null }));
    await show(store, <SumarScreen />);
    expect(screen.getByLabelText('Portada: Público')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('submit'));
    expect(store.getState().ownGigs).toMatchObject([{ image: { kind: 'cover', key: 'publico' }, status: 'pending' }]);
  });

  test('la portada se cambia con un toque y la imagen le gana', async () => {
    const store = await setup();
    await show(store, <SumarScreen />);
    await fireEvent.press(button('Cambiar portada'));
    expect(screen.getAllByRole('radio')).toHaveLength(coverOptions.length);
    expect(screen.getByRole('radio', { name: 'Público', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bombo legüero' }));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByLabelText('Portada: Bombo legüero')).toBeTruthy();
    expect(store.getState().draft.cover).toBe('bombo');
    jest.mocked(pickFlyer).mockResolvedValue({ status: 'ok', uri: 'file:///flyer.jpg', ratio: 0.8 });
    await fireEvent.press(screen.getByTestId('flyer'));
    expect(await screen.findByLabelText('Imagen de la fecha')).toBeTruthy();
    expect(screen.queryByText('Cambiar portada')).toBeNull();
    await fireEvent.press(button('Quitar'));
    expect(screen.getByLabelText('Portada: Bombo legüero')).toBeTruthy();
  });

  test('si una banda ya está en la agenda, la portada es la suya', async () => {
    const store = await setup();
    store.actions.updateDraft(valid({ imageUri: null, lineup: 'Una nueva, feli colina' }));
    await show(store, <SumarScreen />);
    expect(screen.getByLabelText('Portada: Guitarra criolla')).toBeTruthy();
  });

  test('lo opcional está plegado, y a la vista si el borrador ya lo trae', async () => {
    const store = await setup();
    await show(store, <SumarScreen />);
    expect(screen.queryByLabelText(/Quiénes tocan \(/)).toBeNull();
    await fireEvent.press(screen.getByTestId('extras'));
    expect(screen.getByLabelText(/Quiénes tocan \(/)).toBeTruthy();
    await screen.unmount();
    store.actions.updateDraft({ ticketUrl: 'entradas.com/uno' });
    await show(store, <SumarScreen />);
    expect(screen.getByLabelText(/Entradas \(/)).toBeTruthy();
  });

  test('el día y la hora no se eligen solos', async () => {
    const store = await setup();
    await show(store, <SumarScreen />);
    await fireEvent.press(screen.getByTestId('date-time'));
    expect(button('Elegí el día')).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Mañana' }));
    expect(button('Elegí la hora')).toBeDisabled();
    expect(store.getState().draft.startsAt).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /^21\sh$/ }));
    await fireEvent.press(screen.getByTestId('use-date-time'));
    expect(store.getState().draft.startsAt).toBe(instant(addDays(dayKey(Date.now()), 1), '21:00'));
  });
});

describe('lugar', () => {
  test('cada sala tiene id, dirección y un punto propio dentro de la Ciudad', () => {
    expect(new Set(venues.map((v) => v.id)).size).toBe(venues.length);
    for (const venue of venues) {
      expect(venue.address).toMatch(/\d|Parque|Gallardo/);
      expect(venue.area).toBeTruthy();
      expect(isInCaba(venue.lat, venue.lng)).toBe(true);
      expect(venues.filter((v) => v !== venue && distanceMeters(v, venue) < 5)).toEqual([]);
    }
  });

  test.each([
    ['Dock Sud, Avellaneda', -34.644, -58.344], ['Avellaneda centro', -34.6626, -58.3646], ['Isla Maciel', -34.641, -58.3525],
    ['Lanús', -34.671, -58.412], ['Vicente López', -34.5265, -58.473], ['Florida', -34.537, -58.4925], ['San Martín', -34.575, -58.537],
    ['Ciudadela', -34.634, -58.54], ['La Matanza', -34.69, -58.5],
    ['río frente a Núñez', -34.535, -58.435], ['río frente a Aeroparque', -34.55, -58.4], ['río frente a la Reserva', -34.6, -58.335],
  ])('fuera de la Ciudad: %s', (_, lat, lng) => expect(isInCaba(lat, lng)).toBe(false));

  test.each([
    ['Parque de los Niños', -34.5278, -58.4575], ['Ciudad Universitaria', -34.5418, -58.443], ['Costa Salguero', -34.5685, -58.3985],
    ['Club de Pescadores', -34.5609, -58.399], ['Aeroparque', -34.558, -58.416], ['Puerto Nuevo', -34.582, -58.366],
    ['Reserva Ecológica, punta', -34.6024, -58.3469], ['Costanera Sur', -34.6165, -58.356], ['Isla Demarchi', -34.628, -58.351],
    ['Caminito', -34.6394, -58.3627], ['Puente Pueyrredón, lado norte', -34.6545, -58.3738], ['Puente La Noria', -34.7035, -58.4625],
    ['Liniers', -34.6395, -58.5285], ['Puente Saavedra', -34.5415, -58.476],
  ])('dentro de la Ciudad: %s', (_, lat, lng) => expect(isInCaba(lat, lng)).toBe(true));

  test('busca sin tildes ni mayúsculas, por nombre, calle o barrio', () => {
    const ids = (query: string) => searchVenues(query).map((v) => v.id);
    expect(ids('')).toHaveLength(venues.length);
    expect(ids('MOSCU')).toEqual(['moscu']);
    expect(ids('galpon b')).toEqual(['galpon-b']);
    expect(ids('roseti')[0]).toBe('roseti');
    expect(ids('roseti 93')).toEqual(['artlab']);
    expect(ids('villa urquiza')).toEqual(['25-de-mayo']);
    expect(ids('no existe')).toEqual([]);
  });

  test.each([
    ['cck', 'palacio-libertad'], ['centro cultural kirchner', 'palacio-libertad'], ['cc recoleta', 'recoleta'],
    ['C.C. Recoleta', 'recoleta'], ['complejo c art media', 'c-art-media'], ['fernandez fierro', 'caff'],
    ['ricardo rojas', 'rojas'], ['avenida corrientes 857', 'gran-rex'], ['coronel niceto vega 5510', 'niceto'],
    ['j.j.', 'jj'], ['uni club', 'uniclub'], ['niceto club,', 'niceto'], ['av. corrientes 860', 'opera'],
  ])('encuentra "%s" por alias, abreviatura o signos', (query, id) => expect(searchVenues(query)[0]?.id).toBe(id));

  test.each([
    ['Nizeto', 'niceto'], ['nicetto', 'niceto'], ['conex', 'konex'], ['matienso', 'matienzo'], ['roxi', 'roxy'],
    ['strumer', 'strummer'], ['niceto klub', 'niceto'],
  ])('para "%s" ofrece la parecida', (query, id) => {
    expect(searchVenues(query)).toEqual([]);
    expect(similarVenues(query).map((v) => v.id)).toContain(id);
  });

  test('un nombre nuevo no se parece a ninguna', () => {
    for (const query of ['Sala Inventada', 'Sala Sur', 'no existe']) expect(similarVenues(query)).toEqual([]);
  });

  test('un punto cerca o con nombre parecido ofrece la sala de la lista', () => {
    const niceto = venues[0]!;
    const ids = (lat: number, lng: number, name: string) => venuesForPin({ lat, lng }, name).map((v) => v.id);
    expect(ids(niceto.lat + 0.0009, niceto.lng, 'Nizeto')).toEqual(['niceto-bar', 'niceto']);
    expect(ids(-34.62, -58.44, 'Strumer')).toEqual(['strummer']);
    expect(ids(niceto.lat + 0.0001, niceto.lng, '')).toContain('niceto');
    expect(ids(-34.62, -58.44, 'Sala Sur')).toEqual([]);
  });

  test('un error de tipeo ofrece la sala y tocarla la elige', async () => {
    const store = await setup();
    await show(store, <PlaceList />);
    await fireEvent.changeText(screen.getByLabelText('Buscar lugar'), 'Nizeto');
    expect(await screen.findByText(/¿Es alguna de estas\?/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('venue-niceto'));
    expect(store.getState().draft.venue?.id).toBe('niceto');
  });

  test('en el mapa ofrece la sala conocida, y pregunta si un nombre dudoso es público', async () => {
    const store = await setup();
    await show(store, <PlaceMap />);
    await act(async () => jest.mocked(VenueMap).mock.lastCall![0].onPick!({ lat: -34.62, lng: -58.44 }));
    await fireEvent.changeText(screen.getByLabelText('Nombre del lugar'), 'Nizeto');
    expect(screen.getByText('¿Es Niceto Club?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('known-niceto'));
    expect(screen.getByText('Elegiste Niceto Club.')).toBeTruthy();

    await act(async () => jest.mocked(VenueMap).mock.lastCall![0].onPick!({ lat: -34.62, lng: -58.44 }));
    await fireEvent.changeText(screen.getByLabelText('Nombre del lugar'), 'Casa de Marta');
    jest.useFakeTimers();
    await fireEvent.press(screen.getByTestId('use-place'));
    await fireEvent.press(screen.getByTestId('confirm-cancel'));
    await act(async () => jest.advanceTimersByTime(500));
    expect(screen.getByText(/no una casa/)).toBeTruthy();
    expect(store.getState().draft.venue).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Nombre del lugar'), 'Casa de la Música');
    await fireEvent.press(screen.getByTestId('use-place'));
    await fireEvent.press(screen.getByTestId('confirm-accept'));
    await act(async () => jest.advanceTimersByTime(500));
    jest.useRealTimers();
    expect(store.getState().draft.venue).toMatchObject({ name: 'Casa de la Música' });
  });

  test('tocar una sala la elige y vuelve', async () => {
    const store = await setup();
    await show(store, <PlaceList />);
    await fireEvent.changeText(screen.getByLabelText('Buscar lugar'), 'trastiénda');
    const venue = await screen.findByRole('button', { name: /^La Trastienda/ });
    // goBackOr recuerda la vuelta de una prueba anterior y descarta otra a menos de 500 ms.
    const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    try {
      await fireEvent.press(venue);
    } finally {
      clock.mockRestore();
    }
    expect(store.getState().draft.venue?.id).toBe('trastienda');
    expect(router.back).toHaveBeenCalled();
  });

  test('lo que no está se marca en el mapa con lo que se buscó como nombre', async () => {
    const store = await setup();
    await show(store, <PlaceList />);
    await fireEvent.changeText(screen.getByLabelText('Buscar lugar'), 'Sala Sur');
    expect(await screen.findByText(/marcalo en el mapa/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('place-missing'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/sumar/mapa', params: { nombre: 'Sala Sur' } });
    await screen.unmount();

    jest.mocked(KeyboardFill).mockClear();
    await show(store, <PlaceMap />);
    expect(screen.getByTestId('use-place')).toBeDisabled();
    // Los campos ya cuentan el teclado con KeyboardScroll: si además se achica la pantalla, se descuenta dos veces.
    expect(KeyboardFill).not.toHaveBeenCalled();
    expect(KeyboardFooter).toHaveBeenCalled();
    expect(jest.mocked(VenueMap).mock.lastCall![0].style).toEqual({ flex: 1 });
    await act(async () => jest.mocked(VenueMap).mock.lastCall![0].onPick!({ lat: -34.62, lng: -58.44 }));
    expect(jest.mocked(VenueMap).mock.lastCall![0].style).toEqual({ height: expect.any(Number) });
    await fireEvent.changeText(screen.getByLabelText('Nombre del lugar'), '');
    await fireEvent.press(screen.getByTestId('use-place'));
    expect(screen.getByText('Escribí el nombre del lugar.')).toBeTruthy();
    expect(store.getState().draft.venue).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Nombre del lugar'), 'Sala Sur');
    await fireEvent.press(screen.getByTestId('use-place'));
    expect(store.getState().draft.venue).toMatchObject({ name: 'Sala Sur', lat: -34.62 });
    expect(router.dismissTo).toHaveBeenCalledWith('/sumar');
  });
});
