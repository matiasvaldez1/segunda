import { selectAgenda } from '@/store/selectors';
import { STORAGE_KEY } from '@/store/persistence';
import { deviceConnection } from '@/store/connection.web';
import { NOW, confirmed, draft, gigId, memoryStorage, phone, plan, search, setup } from './helpers';

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

const saved = (storage: ReturnType<typeof memoryStorage>) => JSON.parse(storage.data[STORAGE_KEY]!).state;

test('un corte real deja los mensajes sin enviar, y al volver se reintentan', async () => {
  const connection = phone();
  const store = await setup({ connection });
  const { chatId } = confirmed(store);
  connection.cut(true);
  const sent = store.actions.sendMessage(chatId, 'estoy en la puerta');
  if (sent.status !== 'pending') throw new Error(sent.status);
  expect(store.actions.retryMessage(chatId, sent.messageId)).toBe(false);
  connection.cut(false);
  expect(store.actions.retryMessage(chatId, sent.messageId)).toBe(true);
});

test('un corte real rechaza buscar y sumar, y deja los reportes en cola hasta que vuelve', async () => {
  const connection = phone(true);
  const store = await setup({ connection });
  expect(selectAgenda(store.getState(), NOW).status).toBe('offline');
  expect(store.actions.startSearch(gigId(), 'one')).toEqual({ ok: false, reason: 'offline' });
  store.actions.updateDraft(draft());
  expect(store.actions.submitGig()).toEqual({ status: 'refused', reason: 'offline' });
  store.actions.submitReport({ kind: 'gig', gigId: gigId() }, 'otro');
  expect(store.getState().reports[0]!.status).toBe('queued');
  connection.cut(false);
  expect(store.getState().reports[0]!.status).toBe('recorded');
  expect(store.actions.startSearch(gigId(), 'one').ok).toBe(true);
});

test('las propuestas esperan durante el corte y llegan al volver', async () => {
  const connection = phone();
  const store = await setup({ connection });
  const id = search(store);
  connection.cut(true);
  jest.advanceTimersByTime(60_000);
  expect(plan(store, id).status).toBe('searching');
  connection.cut(false);
  expect(plan(store, id).status).toBe('proposed');
});

test('el corte no se guarda ni cambia lo elegido en la pantalla de prueba', async () => {
  const connection = phone();
  const storage = memoryStorage();
  const store = await setup({ connection, storage });
  store.actions.setNetwork('error');
  connection.cut(true);
  expect(store.getState()).toMatchObject({ network: 'offline', chosenNetwork: 'error' });
  await store.flush();
  expect(saved(storage)).toMatchObject({ network: 'error' });
  expect(saved(storage)).not.toHaveProperty('chosenNetwork');
  store.actions.setNetwork('offline');
  connection.cut(false);
  expect(store.getState().network).toBe('offline');
  connection.cut(true);
  store.actions.setNetwork('normal');
  expect(store.getState()).toMatchObject({ network: 'offline', chosenNetwork: 'normal' });
  connection.cut(false);
  expect(store.getState().network).toBe('normal');
});

test('empezar de cero durante un corte no reconecta', async () => {
  const store = await setup({ connection: phone(true) });
  await store.actions.reset();
  expect(store.getState()).toMatchObject({ profile: null, network: 'offline', chosenNetwork: 'normal' });
});

test('abrir sin internet avisa, y los reportes en cola salen al abrir con conexión', async () => {
  const storage = memoryStorage();
  const first = await setup({ storage, connection: phone(true) });
  expect(first.getState().network).toBe('offline');
  first.actions.submitReport({ kind: 'gig', gigId: gigId() }, 'otro');
  await first.flush();
  first.destroy();
  const second = await setup({ storage, withProfile: false, connection: phone() });
  expect(second.getState()).toMatchObject({ network: 'normal', reports: [{ status: 'recorded' }] });
  await second.flush();
  expect(saved(storage).reports).toMatchObject([{ status: 'recorded' }]);
});

test('si el corte pasó con la app dormida, se nota al volver', async () => {
  let offline = false;
  const store = await setup({ connection: { isCut: () => offline, subscribe: () => () => undefined } });
  offline = true;
  store.tick();
  expect(store.getState().network).toBe('offline');
});

test('en web mira navigator.onLine y sus avisos', () => {
  const page = new EventTarget();
  const { addEventListener, removeEventListener } = globalThis;
  const onLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');
  Object.assign(globalThis, {
    addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page),
  });
  try {
    const listener = jest.fn();
    const stop = deviceConnection.subscribe(listener);
    for (const value of [false, true]) {
      Object.defineProperty(navigator, 'onLine', { value, configurable: true });
      page.dispatchEvent(new Event(value ? 'online' : 'offline'));
      expect(deviceConnection.isCut()).toBe(!value);
    }
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    page.dispatchEvent(new Event('offline'));
    expect(listener).toHaveBeenCalledTimes(2);
  } finally {
    Object.assign(globalThis, { addEventListener, removeEventListener });
    if (onLine) Object.defineProperty(navigator, 'onLine', onLine);
    else Reflect.deleteProperty(navigator, 'onLine');
  }
});
