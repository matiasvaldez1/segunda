import { beforeReload, chatsJustBlocked, draftKey } from '@/features/chat/draft-key';
import { keepBlocked, keepDraft, pruneDrafts, readBlocked, readDraft } from '@/features/chat/drafts.web';
import type { Store } from '@/store/store';
import { NOW, confirmed, memoryStorage, plan, setup } from './helpers';
import { sessionMemory } from './navegador';

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  globalThis.sessionStorage = sessionMemory();
});
afterEach(() => jest.useRealTimers());

const kept = () => Object.keys(sessionStorage).filter((key) => key.startsWith('segunda:mensaje:'));

async function writing(mode: 'one' | 'group' = 'group') {
  const storage = memoryStorage();
  const store = await setup({ storage });
  const { planId, chatId } = confirmed(store, mode);
  const chat = () => store.getState().chats.find((c) => c.id === chatId);
  const key = `${chatId}-${chat()!.createdAt}`;
  keepDraft(key, 'Llego tipo ocho');
  const clean = (from: Store = store) => pruneDrafts(from.getState());
  clean();
  expect(readDraft(key)).toBe('Llego tipo ocho');
  return { storage, store, planId, chat, key, clean };
}

test('borrar todo borra lo que quedó sin enviar', async () => {
  const { store, key, clean } = await writing();
  await store.actions.reset();
  clean();
  expect(readDraft(key)).toBe('');
  expect(kept()).toEqual([]);
});

test('salir del plan borra lo que quedó sin enviar', async () => {
  const { store, planId, key, clean } = await writing();
  store.actions.leavePlan(planId);
  clean();
  expect(readDraft(key)).toBe('');
  expect(kept()).toEqual([]);
});

test('bloquear a la única persona del chat borra lo que quedó sin enviar', async () => {
  const { store, planId, chat, clean } = await writing('one');
  store.actions.blockPerson(plan(store, planId).memberIds[0]!);
  clean();
  expect(chat()!.status).toBe('closed');
  expect(kept()).toEqual([]);
});

test.each([
  ['por un bloqueo, borra lo escrito', true],
  ['porque alguien se bajó, lo escrito sigue', false],
])('si el chat queda en pausa %s', async (_, block) => {
  const { store, planId, chat, clean } = await writing();
  while (chat()!.status === 'open') {
    if (block) store.actions.blockPerson(plan(store, planId).memberIds[0]!);
    else store.actions.simulateMemberLeaves(planId);
  }
  clean();
  expect(chat()!.status).toBe('paused');
  expect(kept()).toHaveLength(block ? 0 : 1);
});

test('cuando el chat se archiva, borra lo que quedó sin enviar', async () => {
  const { store, chat, clean } = await writing();
  jest.setSystemTime(NOW + 25 * 24 * 60 * 60_000);
  store.tick();
  clean();
  expect(chat()!.status).toBe('archived');
  expect(kept()).toEqual([]);
});

test('al abrir borra lo de chats que ya no existen y deja lo demás de la pestaña', async () => {
  const { storage, store, key } = await writing();
  await store.flush();
  sessionStorage.setItem('segunda:mensaje:chat-plan-900-1', 'viejo');
  sessionStorage.setItem('segunda:version', 'abc');
  const next = await setup({ storage, withProfile: false });
  pruneDrafts(next.getState());
  expect(kept()).toEqual([`segunda:mensaje:${key}`]);
  expect(sessionStorage.getItem('segunda:version')).toBe('abc');
});

test('con el grupo abierto, solo un bloqueo nuevo de alguien del chat pide borrar lo escrito', async () => {
  const { store, planId, chat } = await writing();
  const [blocked, leaves] = [plan(store, planId).memberIds[0]!, plan(store, planId).memberIds.at(-1)!];
  const after = (act: () => void) => {
    const before = store.getState();
    act();
    return chatsJustBlocked(before, store.getState()).map(draftKey);
  };
  expect(after(() => store.actions.simulateMemberLeaves(planId))).toEqual([]);
  expect(after(() => store.actions.blockPerson(leaves))).toEqual([]);
  expect(after(() => store.actions.blockPerson(blocked))).toEqual([draftKey(chat()!)]);
  expect(chat()!.status).toBe('open');
  expect(after(() => store.actions.toggleSaved('otra'))).toEqual([]);
  expect(after(() => store.actions.unblockPerson(blocked))).toEqual([]);
});

test('si la pestaña se recarga después de un bloqueo hecho en otra, pide borrar lo escrito', async () => {
  const { store, planId, chat } = await writing();
  const onLoad = () => {
    const state = store.getState();
    return chatsJustBlocked(beforeReload(state, readBlocked() ?? state.blockedIds), state).map(draftKey);
  };
  expect(onLoad()).toEqual([]);
  keepBlocked(store.getState().blockedIds);
  store.actions.blockPerson(plan(store, planId).memberIds[0]!);
  expect(chat()!.status).toBe('open');
  expect(onLoad()).toEqual([draftKey(chat()!)]);
  keepBlocked(store.getState().blockedIds);
  expect(onLoad()).toEqual([]);
});
