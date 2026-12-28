import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as mockReact from 'react';

import type { Startup } from '@/store/store';
import { sessionMemory } from './navegador';

const mockStore = { startup: 'ready' as Startup, flush: jest.fn(async () => true) };
jest.mock('@/store', () => ({
  useFlush: () => mockStore.flush,
  useGetStartup: () => () => mockStore.startup,
  useStartup: () => ({ status: mockStore.startup }),
}));

type Version = typeof import('@/lib/app-version.web');

const page = (version: string) => `<script src="/segunda/_expo/static/js/web/entry-${version}.js" defer></script>`;
const answer = (version: string, status = 200) => async () => ({ ok: status < 400, status, text: async () => page(version) });
const noSignal = async () => { throw new TypeError('Load failed'); };

const reload = jest.fn();
const server = { check: answer('bb'), page: answer('bb') } as Record<'check' | 'page', () => Promise<unknown>>;
let events: Record<string, () => void> = {};

/** Lo mínimo de un navegador que usa app-version.web.ts. */
function openPage(): Version {
  events = {};
  Object.assign(globalThis, {
    document: {
      scripts: [{ getAttribute: () => '/segunda/_expo/static/js/web/entry-aa.js' }],
      visibilityState: 'visible',
      addEventListener: (name: string, listener: () => void) => void (events[name] = listener),
      removeEventListener: () => undefined,
      querySelector: () => null,
    },
    location: { href: 'https://ejemplo.com/segunda/perfil', pathname: '/segunda/perfil', reload },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    sessionStorage: sessionMemory(),
    fetch: jest.fn((_url: string, { cache }: RequestInit) => (cache === 'no-store' ? server.check : server.page)()),
  });
  let version: Version;
  jest.isolateModules(() => {
    jest.doMock('react', () => mockReact);
    version = jest.requireActual<Version>('@/lib/app-version.web');
  });
  return version!;
}

const asked = () => jest.mocked(fetch).mock.calls.length;

beforeEach(() => {
  reload.mockClear();
  AbortSignal.timeout ??= () => new AbortController().signal;
  mockStore.startup = 'ready';
  mockStore.flush = jest.fn(async () => true);
  Object.assign(server, { check: answer('bb'), page: answer('bb', 404) });
});
afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
});

test('sin tocar nada recarga sola, aunque la ruta interna responda 404', async () => {
  const { useVersionWatch } = openPage();
  await renderHook(() => useVersionWatch());
  await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
});

test('con la versión nueva ya detectada, volver sin señal no recarga', async () => {
  const { useUpdate, useVersionWatch } = openPage();
  server.page = noSignal;
  const { result } = await renderHook(() => {
    useVersionWatch();
    return useUpdate();
  });
  await waitFor(() => expect(result.current?.status).toBe('ready'));
  server.check = noSignal;
  server.page = answer('bb');
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 10 * 60_000);
  const before = asked();
  await act(async () => events.visibilitychange!());
  expect(asked()).toBe(before + 1);
  expect(reload).not.toHaveBeenCalled();
});

test('el botón sin red lo dice, y con red actualiza', async () => {
  const { updateIfOld, useUpdate } = openPage();
  const { result } = await renderHook(() => useUpdate());
  server.page = noSignal;
  await act(async () => void (await updateIfOld(mockStore.flush)));
  await act(async () => result.current!.update());
  expect(result.current!.status).toBe('offline');
  expect(reload).not.toHaveBeenCalled();
  server.page = answer('bb', 503);
  await act(async () => result.current!.update());
  expect(result.current!.status).toBe('offline');
  server.page = answer('bb');
  await act(async () => result.current!.update());
  expect(reload).toHaveBeenCalledTimes(1);
});

test.each(['loading', 'failed', 'recovered', 'newer'] as const)('con el inicio en %s no recarga sola', async (startup) => {
  mockStore.startup = startup;
  const { useVersionWatch } = openPage();
  await renderHook(() => useVersionWatch());
  await act(async () => events.visibilitychange?.());
  expect(asked()).toBe(startup === 'loading' ? 0 : 1);
  expect(reload).not.toHaveBeenCalled();
});

test('si algo falló y no se pudo guardar lo último, no recarga', async () => {
  const { updateIfOld } = openPage();
  expect(await updateIfOld(async () => false)).toBe(false);
  expect(reload).not.toHaveBeenCalled();
  expect(await updateIfOld(async () => true)).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
});

test('dice por qué no pudo actualizar', async () => {
  const { updateNow } = openPage();
  server.check = noSignal;
  expect(await updateNow(mockStore.flush, false)).toBe('offline');
  server.check = answer('aa');
  expect(await updateNow(mockStore.flush, false)).toBe('current');
  server.check = answer('bb');
  expect(await updateNow(async () => false, false)).toBe('unsafe');
  expect(await updateNow(mockStore.flush, false)).toBe('reloading');
  expect(await updateNow(mockStore.flush, false)).toBe('stuck');
  expect(await updateNow(mockStore.flush, true)).toBe('reloading');
});
