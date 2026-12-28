import { NOW, confirmed, setup } from '@/__tests__/helpers';
import { DAY } from '@/lib/dates';
import { selectMessages, selectUnread } from '@/store';
import { hasVisibleText } from '@/lib/text';
import { chatDay, hiddenReason, isIncoming, unsentReason } from './messages';

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

test('un mensaje fuera de lugar llega oculto, cuenta como nuevo y se va al bloquear a quien lo mandó', async () => {
  const store = await setup();
  const { planId, chatId } = confirmed(store);
  store.actions.markRead(chatId);
  jest.advanceTimersByTime(1000);
  const before = selectMessages(store.getState(), chatId);
  expect(before.every((m) => hiddenReason(m) === null)).toBe(true);
  store.actions.simulateBadMessage(planId);
  const bad = selectMessages(store.getState(), chatId).at(-1)!;
  if (!isIncoming(bad)) throw new Error('autor');
  expect(hiddenReason(bad)).toMatch(/sexual/);
  expect(selectUnread(store.getState(), chatId)).toBe(1);

  store.actions.submitReport({ kind: 'message', messageId: bad.id, chatId, personId: bad.author.personId }, 'sexual');
  expect(store.getState().reports[0]!.summary).toContain('mensaje oculto');
  store.actions.blockPerson(bad.author.personId);
  expect(selectMessages(store.getState(), chatId).some((m) => m.id === bad.id)).toBe(false);
  store.actions.leavePlan(planId);
  store.actions.simulateBadMessage(planId);
  expect(selectMessages(store.getState(), chatId)).toEqual([]);
});

test('por qué no se puede reintentar un mensaje', () => {
  expect(unsentReason('open', 'normal')).toBeNull();
  expect(unsentReason('open', 'error')).toBeNull();
  expect(unsentReason('open', 'offline')).toMatch(/con conexión/);
  expect(unsentReason('archived', 'normal')).toMatch(/archivado/);
  expect(unsentReason('paused', 'error')).toMatch(/en pausa/);
});

test('un texto invisible está vacío; los emojis y signos no', () => {
  for (const text of ['', ' \n', '\u200b', '\u2060\ufeff', '\u3164']) expect(hasVisibleText(text)).toBe(false);
  for (const text of ['a', '👩‍🎤', '❤️', '?', '日', '\u200bhola']) expect(hasVisibleText(text)).toBe(true);
});

test('día relativo', () => {
  expect(chatDay(NOW, NOW)).toBe('Hoy');
  expect(chatDay(NOW - DAY, NOW)).toBe('Ayer');
  expect(chatDay(NOW - 3 * DAY, NOW)).toBe('Vie 25');
});
