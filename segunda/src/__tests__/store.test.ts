import { flyerHeight } from '@/components/gig';
import { agendaGigs } from '@/data/gigs';
import { people } from '@/data/people';
import { venues } from '@/data/venues';
import { DAY, HOUR } from '@/lib/dates';
import {
  selectAgenda, selectBlockedPeople, selectChats, selectGig, selectLineup, selectMessages, selectPendingProposals, selectPlanForGig,
  selectCanReport, selectPlanPeople, selectReportablePeople, selectUnread,
} from '@/store/selectors';
import { emptyForm } from '@/features/perfil/form';
import type { ReportTarget } from '@/store/types';
import { needsReconfirm, plansSameNight } from '@/store/engine';
import { CORRUPT_KEY, STORAGE_KEY, VERSION } from '@/store/persistence';
import { NOW, confirmed, draft, gigId, memoryStorage, plan, profile, search, setup } from './helpers';

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

describe('perfil', () => {
  test('exige 18+, alias válido y hasta 5 bandas', async () => {
    const { actions, getState } = await setup({ withProfile: false });
    const bad = actions.saveProfile({ ...profile, adult: false, alias: 'a', bands: ['1', '2', '3', '4', '5', '6'], genres: [] });
    expect(bad).toMatchObject({ ok: false, errors: { adult: expect.any(String), alias: expect.any(String), bands: expect.any(String), genres: expect.any(String) } });
    expect(getState().onboarding).toBe('pending');
    expect(actions.saveProfile({ ...profile, bands: ['Can', ' can ', ''] })).toEqual({ ok: true });
    expect(getState()).toMatchObject({ onboarding: 'done', profile: { bands: ['Can'] } });
  });

  test('sin perfil se puede explorar y guardar, no buscar ni sumar', async () => {
    const { actions, getState } = await setup({ withProfile: false });
    actions.skipOnboarding();
    expect(selectAgenda(getState(), NOW).total).toBe(11);
    actions.toggleSaved(gigId());
    expect(getState().savedGigIds).toHaveLength(1);
    expect(actions.startSearch(gigId(), 'group')).toEqual({ ok: false, reason: 'needs-profile' });
    actions.updateDraft(draft());
    expect(actions.submitGig()).toEqual({ status: 'refused', reason: 'needs-profile' });
  });
});

test('guardar alterna y con valor explícito es idempotente', async () => {
  const { actions, getState } = await setup();
  const id = gigId();
  actions.toggleSaved(id, true);
  actions.toggleSaved(id, true);
  expect(getState().savedGigIds).toEqual([id]);
  actions.toggleSaved(id);
  expect(getState().savedGigIds).toEqual([]);
  actions.toggleSaved('no-existe');
  expect(getState().savedGigIds).toEqual([]);
});

describe('búsqueda y propuesta', () => {
  test('doble toque no duplica la búsqueda', async () => {
    const store = await setup();
    expect(search(store)).toBe(search(store));
    expect(store.getState().plans).toHaveLength(1);
    expect(store.getState().queue).toHaveLength(1);
  });

  test.each([['one', 1, 1], ['group', 2, 5]] as const)('modo %s propone entre %i y %i personas', async (mode, min, max) => {
    const store = await setup();
    const id = search(store, mode);
    jest.advanceTimersByTime(4000);
    expect(plan(store, id).status).toBe('proposed');
    expect(selectPendingProposals(store.getState())).toHaveLength(1);
    const size = plan(store, id).proposal!.personIds.length;
    expect(size).toBeGreaterThanOrEqual(min);
    expect(size).toBeLessThanOrEqual(max);
  });

  test('cancelar detiene los temporizadores', async () => {
    const store = await setup();
    const id = search(store);
    store.actions.cancelSearch(id);
    expect(jest.getTimerCount()).toBeLessThanOrEqual(1);
    jest.advanceTimersByTime(60_000);
    expect(plan(store, id)).toMatchObject({ status: 'ended', endReason: 'cancelled', proposal: null });
    expect(jest.getTimerCount()).toBe(0);
    expect(search(store)).not.toBe(id);
  });

  test('el chat se abre solo cuando aceptan todos, y una vez', async () => {
    const store = await setup();
    const id = search(store);
    jest.advanceTimersByTime(4000);
    expect(store.getState().chats).toHaveLength(0);
    store.actions.acceptProposal(id);
    store.actions.acceptProposal(id);
    expect(plan(store, id).status).toBe('waiting');
    expect(store.getState().chats).toHaveLength(0);
    jest.advanceTimersByTime(1500);
    expect(plan(store, id).status).toBe('waiting');
    expect(store.getState().chats).toHaveLength(0);
    jest.advanceTimersByTime(12_000);
    expect(plan(store, id)).toMatchObject({ status: 'confirmed', proposal: null });
    expect(store.getState().chats).toHaveLength(1);
    expect(plan(store, id).memberIds.length).toBeGreaterThanOrEqual(2);
  });

  test('cancelar o retirar tarde no dice que terminó: el plan ya está confirmado', async () => {
    const store = await setup();
    const id = search(store);
    jest.advanceTimersByTime(4000);
    const proposalId = plan(store, id).proposal!.id;
    store.actions.acceptProposal(id);
    jest.advanceTimersByTime(12_000);
    expect(store.actions.cancelSearch(id)).toBe(false);
    expect(store.actions.declineProposal(id, proposalId)).toBe(false);
    expect(plan(store, id).status).toBe('confirmed');
    store.actions.leavePlan(id);
    expect(plan(store, id)).toMatchObject({ status: 'ended', endReason: 'left' });
  });

  test('retirar la respuesta a una propuesta vieja no rechaza la nueva', async () => {
    const store = await setup();
    store.actions.setOthers('decline');
    const id = search(store);
    jest.advanceTimersByTime(4000);
    const old = plan(store, id).proposal!.id;
    store.actions.acceptProposal(id);
    jest.advanceTimersByTime(14_000);
    expect(plan(store, id).status).toBe('proposed');
    expect(store.actions.declineProposal(id, old)).toBe(false);
    expect(plan(store, id).status).toBe('proposed');
  });

  test('las propuestas de grupo van de 3 a 6 personas, y aparecen todos los tamaños', async () => {
    const store = await setup();
    const sizes = new Set<number>();
    for (const gig of agendaGigs) {
      const id = search(store, 'group', gig.id);
      for (let i = 0; i < 3; i++) {
        jest.advanceTimersByTime(6000);
        const { proposal } = plan(store, id);
        if (!proposal) break;
        sizes.add(proposal.personIds.length + 1);
        store.actions.declineProposal(id, proposal.id);
      }
      store.actions.cancelSearch(id);
    }
    expect([...sizes].sort()).toEqual([3, 4, 5, 6]);
  });

  test('en la primera propuesta de cada fecha nadie comparte avatar', async () => {
    const store = await setup();
    for (const gig of agendaGigs) {
      const id = search(store, 'group', gig.id);
      jest.advanceTimersByTime(4000);
      const faces = selectPlanPeople(plan(store, id)).map((p) => p.avatarId);
      expect(new Set(faces).size).toBe(faces.length);
      store.actions.cancelSearch(id);
    }
  });

  test('dos personas con el mismo avatar tienen otro fondo', () => {
    const faces = people.map((p) => `${p.avatarId} ${p.avatarColor ?? ''}`);
    expect(new Set(faces).size).toBe(people.length);
  });

  test('rechazar vuelve a buscar y no repite personas', async () => {
    const store = await setup();
    const id = search(store, 'one');
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(6000);
      seen.push(plan(store, id).proposal!.personIds[0]!);
      const proposalId = plan(store, id).proposal!.id;
      expect(store.actions.declineProposal(id, proposalId)).toBe(true);
      expect(store.actions.declineProposal(id, proposalId)).toBe(false);
    }
    expect(new Set(seen).size).toBe(12);
    jest.advanceTimersByTime(6000);
    expect(plan(store, id)).toMatchObject({ status: 'searching', stalled: true });
  });

  test('no propone gente que ya está en otro plan de esa noche', async () => {
    const store = await setup();
    const first = agendaGigs.find((g) => g.id === gigId())!;
    store.actions.updateDraft(draft({ startsAt: first.startsAt + HOUR }));
    const sent = store.actions.submitGig();
    if (sent.status !== 'submitted') throw new Error(sent.status);
    store.actions.resolveSubmission(sent.gigId, 'approved');
    const other = selectPlanForGig(store.getState(), sent.gigId)!.id;
    jest.advanceTimersByTime(4000);
    const taken = plan(store, other).proposal!.personIds;
    expect(plansSameNight(store.getState(), first).map((p) => p.id)).toEqual([other]);
    expect(plansSameNight(store.getState(), agendaGigs.find((g) => g.day !== first.day)!)).toEqual([]);

    const id = search(store);
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      jest.advanceTimersByTime(6000);
      const { proposal } = plan(store, id);
      if (!proposal) break;
      seen.push(...proposal.personIds);
      store.actions.declineProposal(id, proposal.id);
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((p) => taken.includes(p))).toEqual([]);

    store.actions.cancelSearch(other);
    expect(plansSameNight(store.getState(), first)).toEqual([]);
  });

  test('al quedarse sin gente no dice también que sigue buscando', async () => {
    const store = await setup();
    store.actions.setOthers('decline');
    const id = search(store);
    for (let i = 0; i < 12 && !plan(store, id).stalled; i++) {
      jest.advanceTimersByTime(6000);
      store.actions.acceptProposal(id);
      jest.advanceTimersByTime(8000);
    }
    expect(plan(store, id)).toMatchObject({ stalled: true, notice: null });
  });

  test('si otra persona no acepta, no se dice quién ni por qué', async () => {
    const store = await setup();
    store.actions.setOthers('decline');
    const id = search(store);
    jest.advanceTimersByTime(4000);
    store.actions.acceptProposal(id);
    jest.advanceTimersByTime(8000);
    expect(store.getState().chats).toHaveLength(0);
    const p = plan(store, id);
    expect(p.pastPersonIds.length).toBeGreaterThanOrEqual(2);
    expect(['searching', 'proposed']).toContain(p.status);
  });

  test('no se puede buscar cuando la fecha ya empezó, y la búsqueda abierta vence', async () => {
    const store = await setup();
    const gig = agendaGigs[0]!;
    const id = search(store, 'group', gig.id);
    jest.setSystemTime(gig.startsAt + 1000);
    store.tick();
    expect(plan(store, id)).toMatchObject({ status: 'ended', endReason: 'expired' });
    expect(store.actions.startSearch(gig.id, 'one')).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('chat', () => {
  test('exige aceptar el aviso, entrega, responde y marca leído', async () => {
    const store = await setup();
    const id = search(store, 'one');
    jest.advanceTimersByTime(4000);
    store.actions.acceptProposal(id);
    jest.advanceTimersByTime(4000);
    const chatId = plan(store, id).chatId!;
    expect(store.actions.sendMessage(chatId, 'hola')).toEqual({ status: 'rejected', reason: 'notice' });
    store.actions.acceptChatNotice();
    store.actions.markRead(chatId);
    expect(selectUnread(store.getState(), chatId)).toBe(0);
    expect(store.actions.sendMessage(chatId, 'boludo, llego tarde').status).toBe('sent');
    expect(store.actions.sendMessage(chatId, 'boludo, llego tarde')).toEqual({ status: 'rejected', reason: 'duplicate' });
    jest.advanceTimersByTime(3000);
    expect(selectUnread(store.getState(), chatId)).toBe(1);
    store.actions.markRead(chatId);
    expect(selectUnread(store.getState(), chatId)).toBe(0);
  });

  test('advierte, bloquea enlaces y retiene amenazas', async () => {
    const store = await setup();
    const { chatId } = confirmed(store);
    const count = () => selectMessages(store.getState(), chatId).length;
    const before = count();
    expect(store.actions.sendMessage(chatId, 'mi cel 11 5555 4444').status).toBe('warn');
    expect(store.actions.sendMessage(chatId, 'www.algo.com', { confirmed: true }).status).toBe('blocked');
    expect(store.actions.sendMessage(chatId, '   ')).toEqual({ status: 'rejected', reason: 'empty' });
    expect(store.actions.sendMessage(chatId, '\u200b\u200d\ufeff ')).toEqual({ status: 'rejected', reason: 'empty' });
    expect(store.actions.sendMessage(chatId, 'a'.repeat(501))).toEqual({ status: 'rejected', reason: 'too-long' });
    expect(count()).toBe(before);
    expect(store.actions.sendMessage(chatId, 'te voy a matar').status).toBe('held');
    jest.advanceTimersByTime(10_000);
    expect(count()).toBe(before + 1);
    expect(store.actions.sendMessage(chatId, 'mi cel 11 5555 4444', { confirmed: true }).status).toBe('sent');
    for (const text of ['sos un hijo de puta', 'callate gorda']) {
      expect(store.actions.sendMessage(chatId, text, { confirmed: true }).status).toBe('sent');
    }
    expect(store.getState().queue.filter((e) => e.type === 'message')).toEqual([]);
    store.actions.setNetwork('offline');
    const pending = store.actions.sendMessage(chatId, 'ojalá te mueras', { confirmed: true });
    if (pending.status !== 'pending') throw new Error(pending.status);
    store.actions.setNetwork('normal');
    store.actions.retryMessage(chatId, pending.messageId);
    expect(store.getState().queue.filter((e) => e.type === 'message')).toEqual([]);
  });

  test('sin conexión queda pendiente, se reintenta o se descarta', async () => {
    const store = await setup();
    const { chatId } = confirmed(store);
    store.actions.setNetwork('offline');
    const first = store.actions.sendMessage(chatId, 'estoy en la puerta');
    const second = store.actions.sendMessage(chatId, 'otro');
    if (first.status !== 'pending' || second.status !== 'pending') throw new Error('debía quedar pendiente');
    expect(store.actions.retryMessage(chatId, first.messageId)).toBe(false);
    store.actions.discardMessage(chatId, second.messageId);
    store.actions.setNetwork('normal');
    expect(store.actions.retryMessage(chatId, first.messageId)).toBe(true);
    expect(store.actions.retryMessage(chatId, first.messageId)).toBe(false);
    const mine = selectMessages(store.getState(), chatId).filter((m) => m.author === 'me');
    expect(mine).toMatchObject([{ text: 'estoy en la puerta', status: 'sent' }]);
  });

  test('un chat en pausa se archiva cuando pasa la fecha', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store);
    while (plan(store, planId).status !== 'paused') store.actions.simulateMemberLeaves(planId);
    jest.setSystemTime(agendaGigs.find((g) => g.id === gigId())!.startsAt + 7 * HOUR);
    store.tick();
    expect(plan(store, planId)).toMatchObject({ status: 'ended', endReason: 'done' });
    expect(store.getState().chats.find((c) => c.id === chatId)!.status).toBe('archived');
  });

  test('se archiva un día después y se borra a los 30', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store);
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    jest.setSystemTime(gig.startsAt + 7 * HOUR);
    store.tick();
    expect(plan(store, planId)).toMatchObject({ status: 'ended', endReason: 'done' });
    expect(store.actions.sendMessage(chatId, 'llegué bien').status).toBe('sent');
    jest.setSystemTime(gig.startsAt + 2 * DAY);
    store.tick();
    expect(store.actions.sendMessage(chatId, 'hola')).toEqual({ status: 'rejected', reason: 'closed' });
    expect(selectChats(store.getState())).toMatchObject([{ status: 'archived' }]);
    jest.setSystemTime(gig.startsAt + 40 * DAY);
    store.tick();
    expect(store.getState().chats).toEqual([]);
    expect(plan(store, planId).chatId).toBeNull();
    expect(selectReportablePeople(plan(store, planId)).length).toBeGreaterThan(0);
  });
});

describe('bloqueo, salida y reportes', () => {
  test('bloquear de a dos corta el contacto y no vuelve a proponer', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store, 'one');
    const personId = plan(store, planId).memberIds[0]!;
    store.actions.sendMessage(chatId, 'hola');
    store.actions.blockPerson(personId);
    store.actions.blockPerson(personId);
    expect(plan(store, planId)).toMatchObject({ status: 'ended', endReason: 'blocked' });
    expect(selectMessages(store.getState(), chatId)).toEqual([]);
    expect(selectChats(store.getState())).toEqual([]);
    expect(store.getState().queue).toEqual([]);
    const next = search(store, 'one');
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(6000);
      expect(plan(store, next).proposal?.personIds ?? []).not.toContain(personId);
      const proposal = plan(store, next).proposal;
      if (proposal) store.actions.declineProposal(next, proposal.id);
    }
    const report = store.actions.submitReport({ kind: 'person', personId, planId }, 'acoso', ' insistió ');
    expect(store.actions.submitReport({ kind: 'person', personId, planId }, 'acoso', 'insistió')).toBe(report);
    expect(store.getState().reports).toHaveLength(1);
    expect(selectBlockedPeople(store.getState())).toHaveLength(1);
  });

  test('bloquear en un grupo separa sin decir quién y pausa si quedan dos', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store, 'group');
    while (plan(store, planId).memberIds.length > 2) store.actions.simulateMemberLeaves(planId);
    expect(plan(store, planId).status).toBe('confirmed');
    const [blocked] = plan(store, planId).memberIds;
    store.actions.blockPerson(blocked!);
    expect(plan(store, planId)).toMatchObject({ status: 'paused', pairAccepted: false });
    const messages = selectMessages(store.getState(), chatId);
    expect(messages.at(-1)).toMatchObject({ author: 'system', text: 'El grupo cambió y quedaron dos. El chat está en pausa.' });
    expect(messages.some((m) => typeof m.author !== 'string' && m.author.personId === blocked)).toBe(false);
    expect(store.actions.sendMessage(chatId, 'hola')).toEqual({ status: 'rejected', reason: 'paused' });
    jest.advanceTimersByTime(60_000);
    expect(plan(store, planId).status).toBe('paused');
    store.actions.continueAsPair(planId);
    store.actions.continueAsPair(planId);
    expect(plan(store, planId).status).toBe('paused');
    jest.advanceTimersByTime(3000);
    expect(plan(store, planId)).toMatchObject({ status: 'confirmed', mode: 'one' });
    expect(store.actions.sendMessage(chatId, 'seguimos').status).toBe('sent');
  });

  test('si la otra persona no quiere seguir de a dos, el plan termina', async () => {
    const store = await setup();
    const { planId } = confirmed(store);
    while (plan(store, planId).status !== 'paused') store.actions.simulateMemberLeaves(planId);
    store.actions.setOthers('decline');
    store.actions.continueAsPair(planId);
    jest.advanceTimersByTime(3000);
    expect(plan(store, planId)).toMatchObject({ status: 'ended', endReason: 'dissolved', notice: 'pair-dissolved' });
  });

  test('bloquear durante una propuesta la descarta', async () => {
    const store = await setup();
    const id = search(store);
    jest.advanceTimersByTime(4000);
    store.actions.acceptProposal(id);
    store.actions.blockPerson(plan(store, id).proposal!.personIds[0]!);
    expect(plan(store, id)).toMatchObject({ status: 'searching', notice: null, proposal: null });
    jest.advanceTimersByTime(3000);
    expect(store.getState().chats).toEqual([]);
  });

  test('bloquear después de la fecha también corta el chat abierto', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store, 'one');
    jest.setSystemTime(agendaGigs.find((g) => g.id === gigId())!.startsAt + 7 * HOUR);
    store.tick();
    store.actions.blockPerson(plan(store, planId).memberIds[0]!);
    expect(store.getState().chats.find((c) => c.id === chatId)!.status).toBe('closed');
  });

  test('salir corta el acceso y permite reportar y buscar de nuevo', async () => {
    const store = await setup();
    const { planId, chatId } = confirmed(store);
    const messageId = store.getState().chats[0]!.messages.at(-1)!.id;
    store.actions.leavePlan(planId);
    store.actions.leavePlan(planId);
    expect(plan(store, planId)).toMatchObject({ status: 'ended', endReason: 'left' });
    expect(selectMessages(store.getState(), chatId)).toEqual([]);
    expect(selectPlanForGig(store.getState(), gigId())).toBeNull();
    expect(selectReportablePeople(plan(store, planId)).length).toBeGreaterThanOrEqual(2);
    store.actions.setNetwork('offline');
    store.actions.submitReport({ kind: 'message', messageId, chatId, planId }, 'otro');
    expect(store.getState().reports[0]).toMatchObject({ status: 'queued' });
    store.actions.setNetwork('normal');
    expect(store.getState().reports[0]).toMatchObject({ status: 'recorded', summary: expect.stringContaining('Fin del Mundo') });
    expect(search(store)).not.toBe(planId);
  });
});

describe('reportar', () => {
  test('solo personas, chats, mensajes y fechas propias', async () => {
    const store = await setup();
    const can = (target: ReportTarget) => selectCanReport(store.getState(), target);
    expect(can({ kind: 'person', personId: 'p-garua' })).toBe(false);
    expect(can({ kind: 'plan', planId: 'nope' })).toBe(false);
    expect(can({ kind: 'gig', gigId: 'zzz' })).toBe(false);
    expect(can({ kind: 'gig', gigId: gigId() })).toBe(true);

    const { planId, chatId } = confirmed(store);
    const personId = plan(store, planId).memberIds[0]!;
    const messageId = selectMessages(store.getState(), chatId).find((m) => typeof m.author !== 'string')!.id;
    expect(can({ kind: 'person', personId, planId, chatId, gigId: gigId() })).toBe(true);
    expect(can({ kind: 'message', messageId, chatId, planId, personId })).toBe(true);
    expect(can({ kind: 'message', messageId: 'm999', chatId, planId })).toBe(false);
    store.actions.blockPerson(personId);
    store.actions.leavePlan(planId);
    expect(can({ kind: 'person', personId, planId })).toBe(true);
    expect(can({ kind: 'plan', planId })).toBe(true);
  });
});

describe('sumar fecha', () => {
  test('no acepta fechas a más de un año', async () => {
    const { actions } = await setup();
    actions.updateDraft(draft({ startsAt: NOW + 400 * DAY }));
    expect(actions.submitGig()).toMatchObject({ status: 'invalid', errors: { startsAt: expect.stringContaining('12 meses') } });
    actions.updateDraft({ startsAt: NOW + 364 * DAY });
    expect(actions.submitGig().status).toBe('submitted');
  });

  test('detecta la misma fecha del otro lado de la medianoche, y no la de la noche siguiente', async () => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.name === 'Turno Noche')!;
    actions.updateDraft(draft({ name: gig.name, venue: gig.venue, startsAt: gig.startsAt + HOUR }));
    expect(actions.submitGig()).toEqual({ status: 'maybe-duplicate', gigId: gig.id });
    actions.updateDraft({ startsAt: gig.startsAt + DAY });
    expect(actions.submitGig().status).toBe('submitted');
  });

  test('una repetida de una cancelada se puede enviar igual', async () => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    actions.changeGig(gig.id, 'cancelled');
    actions.updateDraft(draft({ name: gig.name, venue: gig.venue, startsAt: gig.startsAt }));
    expect(actions.submitGig()).toEqual({ status: 'maybe-duplicate', gigId: gig.id });
    expect(actions.submitGig({ confirmDistinct: true }).status).toBe('submitted');
  });

  test('aprobada sin conexión, la búsqueda prometida igual empieza', async () => {
    const { actions, getState } = await setup();
    actions.updateDraft(draft());
    const sent = actions.submitGig();
    if (sent.status !== 'submitted') throw new Error();
    actions.setNetwork('offline');
    actions.resolveSubmission(sent.gigId, 'approved');
    expect(getState().plans).toMatchObject([{ gigId: sent.gigId, status: 'searching' }]);
    actions.setNetwork('normal');
    jest.advanceTimersByTime(8000);
    expect(getState().plans[0]!.status).toBe('proposed');
  });

  test('valida los datos', async () => {
    const { actions } = await setup();
    expect(actions.submitGig()).toMatchObject({ status: 'invalid', errors: { name: expect.any(String), venue: expect.any(String), startsAt: expect.any(String) } });
    actions.updateDraft(draft({ startsAt: NOW - 1, venue: { ...venues[0]!, lat: -34.9 }, name: 'mirá www.algo.com' }));
    expect(actions.submitGig()).toMatchObject({ status: 'invalid', errors: { startsAt: expect.any(String), venue: expect.any(String), name: expect.any(String) } });
  });

  test('queda pendiente fuera de la agenda y el doble envío no duplica', async () => {
    const { actions, getState } = await setup();
    actions.updateDraft(draft());
    const result = actions.submitGig();
    if (result.status !== 'submitted') throw new Error(result.status);
    expect(actions.submitGig().status).toBe('invalid');
    expect(getState().ownGigs).toMatchObject([{ status: 'pending', alsoSeeking: true }]);
    expect(selectAgenda(getState(), NOW).total).toBe(11);
    expect(actions.startSearch(result.gigId, 'group')).toEqual({ ok: false, reason: 'unavailable' });

    actions.updateDraft(draft({ name: '  HUMEDAD relativa ' }));
    expect(actions.submitGig()).toEqual({ status: 'duplicate', gigId: result.gigId });

    actions.resolveSubmission(result.gigId, 'approved');
    actions.resolveSubmission(result.gigId, 'approved');
    expect(selectAgenda(getState(), NOW).total).toBe(12);
    expect(getState().plans).toHaveLength(1);
  });

  test('dos salas vecinas a la misma hora no son la misma fecha', async () => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    actions.updateDraft(draft({ venue: venues.find((v) => v.id === 'humboldt')!, startsAt: gig.startsAt }));
    expect(actions.submitGig().status).toBe('submitted');
  });

  test.each([
    ['otra sala del complejo, mismo nombre', { name: 'Fin del Mundo', venue: 'humboldt' }, 'maybe-duplicate'],
    ['otra sala del complejo, por quiénes tocan', { name: 'Una noche', lineup: 'Otra banda, Fin del Mundo', venue: 'niceto-bar' }, 'maybe-duplicate'],
    ['otra sala del complejo, otro show', { name: 'Humedad Relativa', venue: 'niceto-bar' }, 'submitted'],
    ['sala lejana, mismo nombre', { name: 'Fin del Mundo', venue: 'vorterix' }, 'submitted'],
    ['otra sala lejana, mismo nombre', { name: 'Fin del Mundo', venue: 'konex' }, 'submitted'],
  ])('repetidas: %s', async (_, { venue, ...patch }, status) => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    actions.updateDraft(draft({ ...patch, venue: venues.find((v) => v.id === venue)!, startsAt: gig.startsAt }));
    expect(actions.submitGig().status).toBe(status);
    if (status === 'maybe-duplicate') expect(actions.submitGig({ confirmDistinct: true }).status).toBe('submitted');
  });

  test('repetidas: el nombre de una sola banda del festival, a otra hora', async () => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.artists.includes('Dum Chica'))!;
    for (const name of ['Dum Chica', 'DUM CHICA y amigas']) {
      actions.updateDraft(draft({ name, venue: gig.venue, startsAt: gig.startsAt - 2 * HOUR }));
      expect(actions.submitGig()).toEqual({ status: 'maybe-duplicate', gigId: gig.id });
    }
  });

  test('detecta repetidas de la agenda por nombre, lugar y día', async () => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    actions.updateDraft(draft({ name: 'fin del MUNDO', venue: { ...gig.venue, id: 'otro', name: 'Niceto' }, startsAt: gig.startsAt + HOUR }));
    expect(actions.submitGig()).toEqual({ status: 'maybe-duplicate', gigId: gig.id });
    actions.updateDraft({ startsAt: gig.startsAt });
    expect(actions.submitGig({ confirmDistinct: true })).toEqual({ status: 'duplicate', gigId: gig.id });
    actions.updateDraft({ name: 'Fin del Mundo y amigas' });
    expect(actions.submitGig()).toEqual({ status: 'maybe-duplicate', gigId: gig.id });
    expect(actions.submitGig({ confirmDistinct: true }).status).toBe('submitted');
  });

  test('cargar dos veces lo mismo no crea dos, ni pendiente ni rechazada, ni diciendo que es otra', async () => {
    const { actions, getState } = await setup();
    const same = draft({ imageUri: null });
    actions.updateDraft(same);
    const sent = actions.submitGig();
    if (sent.status !== 'submitted') throw new Error(sent.status);
    actions.updateDraft(same);
    expect(actions.submitGig({ confirmDistinct: true })).toEqual({ status: 'duplicate', gigId: sent.gigId });
    actions.updateDraft({ startsAt: same.startsAt! + 2 * HOUR });
    expect(actions.submitGig({ confirmDistinct: true }).status).toBe('submitted');
    actions.updateDraft(same);
    expect(actions.submitGig({ confirmDistinct: true })).toEqual({ status: 'duplicate', gigId: sent.gigId });
    actions.resolveSubmission(sent.gigId, 'rejected');
    actions.updateDraft(same);
    expect(actions.submitGig({ confirmDistinct: true })).toEqual({ status: 'submitted', gigId: sent.gigId });
    expect(getState().ownGigs).toHaveLength(2);
  });

  test('una fecha sin imagen se guarda, vuelve al reabrir y se puede corregir', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    store.actions.updateDraft(draft({ imageUri: null }));
    const sent = store.actions.submitGig();
    if (sent.status !== 'submitted') throw new Error(sent.status);
    store.actions.resolveSubmission(sent.gigId, 'rejected');
    await store.flush();
    const again = await setup({ storage, withProfile: false });
    expect(again.getState().ownGigs).toMatchObject([{ id: sent.gigId, image: { kind: 'cover', key: 'publico' } }]);
    again.actions.editSubmission(sent.gigId);
    expect(again.getState().draft).toMatchObject({ imageUri: null, cover: 'publico', replacesId: sent.gigId });
  });

  test('rechazada se corrige sin duplicarse y al aprobarse busca segunda', async () => {
    const { actions, getState } = await setup();
    actions.updateDraft(draft({ imageRatio: 0.8 }));
    const sent = actions.submitGig();
    if (sent.status !== 'submitted') throw new Error();
    actions.resolveSubmission(sent.gigId, 'rejected');
    expect(getState().ownGigs[0]).toMatchObject({ status: 'rejected', rejectionReason: expect.any(String) });
    actions.editSubmission(sent.gigId);
    actions.updateDraft({ lineup: 'Los Otros' });
    actions.editSubmission(sent.gigId);
    expect(getState().draft.lineup).toBe('Los Otros');
    expect(getState().draft).toMatchObject({ name: 'Humedad Relativa', imageRatio: 0.8, replacesId: sent.gigId });
    const again = actions.submitGig();
    expect(again).toEqual({ status: 'submitted', gigId: sent.gigId });
    if (again.status !== 'submitted') throw new Error();
    expect(getState().ownGigs).toHaveLength(1);
    actions.resolveSubmission(again.gigId, 'approved');
    expect(getState().plans).toMatchObject([{ gigId: sent.gigId, status: 'searching' }]);
  });

  test.each([
    ['nombre mal escrito y una hora después', { name: 'Fin del Mumdo' }, 1, 'maybe-duplicate'],
    ['otro nombre, a dos horas', { name: 'Humedad Relativa' }, 2, 'maybe-duplicate'],
    ['otro nombre, a tres horas', { name: 'Humedad Relativa' }, 3, 'submitted'],
  ])('repetidas en la misma sala: %s', async (_, patch, hours, status) => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    actions.updateDraft(draft({ ...patch, venue: gig.venue, startsAt: gig.startsAt + hours * HOUR }));
    expect(actions.submitGig().status).toBe(status);
  });

  test.each([
    ['a 100 m, mismo nombre', { name: 'Fin del Mundo' }, 0.0009, 'maybe-duplicate'],
    ['a 1 km, mal escrito', { name: 'Fin del Mumdo' }, 0.009, 'maybe-duplicate'],
    ['a 100 m, otro show', { name: 'Humedad Relativa' }, 0.0009, 'submitted'],
  ])('repetidas con el lugar marcado a mano: %s', async (_, patch, offset, status) => {
    const { actions } = await setup();
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    const venue = { ...gig.venue, id: 'pin-1', name: 'Nizeto', lat: gig.venue.lat + offset };
    actions.updateDraft(draft({ ...patch, venue, startsAt: gig.startsAt }));
    expect(actions.submitGig().status).toBe(status);
  });

  test('la proporción de la imagen se guarda, y una imagen vieja sin ese dato no se pierde', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    store.actions.updateDraft(draft({ imageRatio: 0.8 }));
    store.actions.submitGig();
    store.actions.updateDraft(draft({ name: 'Otra noche', startsAt: NOW + 5 * DAY }));
    store.actions.submitGig();
    await store.flush();
    const [first, second] = (await setup({ storage, withProfile: false })).getState().ownGigs;
    expect(first!.image).toMatchObject({ kind: 'uri', ratio: 0.8 });
    expect(second!.image).not.toHaveProperty('ratio');
    expect(flyerHeight(first!)).toBe(1.25);
    expect(flyerHeight(second!)).toBe(1.25);
    expect(flyerHeight({ ...first!, image: { kind: 'uri', uri: 'x', ratio: 0.46 } })).toBe(1.5);
    expect(flyerHeight({ ...first!, image: null })).toBeNull();
  });

  test('quiénes tocan se muestra salvo que sea el mismo nombre de la fecha', () => {
    const gig = agendaGigs.find((g) => g.id === gigId())!;
    expect(selectLineup({ ...gig, name: 'Festival Raro', artists: ['Las Ligas Menores'] })).toEqual(['Las Ligas Menores']);
    expect(selectLineup({ ...gig, name: 'Fin del Mundo', artists: ['FIN del mundo'] })).toEqual([]);
    expect(selectLineup({ ...gig, artists: ['Uno', 'Dos'] })).toEqual(['Uno', 'Dos']);
  });
});

describe('una fecha propia pendiente', () => {
  const pending = async () => {
    const store = await setup();
    store.actions.updateDraft(draft());
    const sent = store.actions.submitGig();
    if (sent.status !== 'submitted') throw new Error(sent.status);
    return { store, id: sent.gigId };
  };

  test('se corrige sin crear otra', async () => {
    const { store, id } = await pending();
    store.actions.editSubmission(id);
    expect(store.getState().draft).toMatchObject({ name: 'Humedad Relativa', replacesId: id });
    store.actions.updateDraft({ name: 'Humedad Absoluta' });
    expect(store.actions.submitGig()).toEqual({ status: 'submitted', gigId: id });
    expect(store.getState().ownGigs).toMatchObject([{ id, name: 'Humedad Absoluta', status: 'pending' }]);
  });

  test('si se aprueba mientras se corrige, no se duplica ni se pisa', async () => {
    const { store, id } = await pending();
    store.actions.editSubmission(id);
    store.actions.resolveSubmission(id, 'approved');
    expect(store.actions.submitGig()).toEqual({ status: 'duplicate', gigId: id });
    expect(store.getState().ownGigs).toMatchObject([{ id, status: 'approved' }]);
  });

  test('se borra junto con su corrección, pero no otro borrador', async () => {
    const { store, id } = await pending();
    store.actions.editSubmission(id);
    expect(store.actions.withdrawGig(id)).toBe(true);
    expect(store.getState().ownGigs).toEqual([]);
    expect(store.getState().draft.name).toBe('');
    expect(store.actions.withdrawGig(id)).toBe(false);

    const other = await pending();
    other.store.actions.updateDraft({ name: 'Otra' });
    other.store.actions.withdrawGig(other.id);
    expect(other.store.getState().draft.name).toBe('Otra');
  });

  test.each(['approved', 'rejected'] as const)('%s ya no se borra', async (status) => {
    const { store, id } = await pending();
    store.actions.resolveSubmission(id, status);
    expect(store.actions.withdrawGig(id)).toBe(false);
    expect(store.getState().ownGigs).toHaveLength(1);
  });
});

test('lineup y entradas quedan en la fecha y vuelven al corregirla', async () => {
  const storage = memoryStorage();
  const store = await setup({ storage });
  store.actions.updateDraft(draft({ lineup: 'Uno, , Dos ', ticketUrl: 'entradas.com/uno' }));
  const sent = store.actions.submitGig();
  if (sent.status !== 'submitted') throw new Error(sent.status);
  store.actions.resolveSubmission(sent.gigId, 'rejected');
  store.actions.editSubmission(sent.gigId);
  await store.flush();
  const { draft: saved, ownGigs } = (await setup({ storage, withProfile: false })).getState();
  expect(ownGigs[0]).toMatchObject({ artists: ['Uno', 'Dos'], ticketUrl: 'https://entradas.com/uno' });
  expect(saved).toMatchObject({ lineup: 'Uno, Dos', ticketUrl: 'https://entradas.com/uno' });
});

describe('cambios en una fecha', () => {
  const current = (store: Awaited<ReturnType<typeof setup>>) => selectGig(store.getState(), gigId())!;

  test('un cambio de horario se ve en todos lados y pide confirmar de nuevo', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    const { planId, chatId } = confirmed(store);
    const before = current(store).startsAt;
    store.actions.changeGig(gigId(), 'rescheduled');
    expect(current(store).startsAt).toBe(before + HOUR);
    const listed = selectAgenda(store.getState(), NOW).days.flatMap((d) => d.gigs).find((g) => g.id === gigId())!;
    expect(listed.startsAt).toBe(before + HOUR);
    expect(selectMessages(store.getState(), chatId).at(-1)).toMatchObject({ author: 'system', text: expect.stringMatching(/21\sh/) });
    await store.flush();
    const next = await setup({ storage, withProfile: false });
    expect(needsReconfirm(plan(next, planId), current(next))).toBe(true);
    next.actions.reconfirmPlan(planId);
    expect(needsReconfirm(plan(next, planId), current(next))).toBe(false);
    jest.setSystemTime(before + 1000);
    next.tick();
    expect(plan(next, planId).status).toBe('confirmed');
  });

  test('aceptar una propuesta acepta también el horario nuevo', async () => {
    const store = await setup();
    const id = search(store);
    jest.advanceTimersByTime(4000);
    store.actions.changeGig(gigId(), 'rescheduled');
    store.actions.acceptProposal(id);
    expect(needsReconfirm(plan(store, id), current(store))).toBe(false);
  });

  test('una cancelada no se busca más, descarta la propuesta y no manda otras', async () => {
    const store = await setup();
    const id = search(store);
    jest.advanceTimersByTime(4000);
    store.actions.changeGig(gigId(), 'cancelled');
    store.actions.changeGig(gigId(), 'rescheduled');
    expect(current(store).status).toBe('cancelled');
    expect(selectPendingProposals(store.getState())).toEqual([]);
    jest.advanceTimersByTime(60_000);
    expect(plan(store, id)).toMatchObject({ status: 'searching', proposal: null });
    store.actions.cancelSearch(id);
    expect(store.actions.startSearch(gigId(), 'group')).toEqual({ ok: false, reason: 'unavailable' });
  });
});

describe('condiciones de prueba', () => {
  test('agenda según la red y acciones rechazadas', async () => {
    const store = await setup();
    const agenda = () => selectAgenda(store.getState(), NOW);
    store.actions.setNetwork('empty');
    expect(agenda()).toMatchObject({ status: 'ready', total: 0 });
    store.actions.setNetwork('error');
    expect(agenda()).toMatchObject({ status: 'error', total: 0 });
    store.actions.setNetwork('offline');
    expect(agenda()).toMatchObject({ status: 'offline', total: 11 });
    expect(store.actions.startSearch(gigId(), 'one')).toEqual({ ok: false, reason: 'offline' });
  });

  test('sin conexión las propuestas esperan y llegan al volver', async () => {
    const store = await setup();
    const id = search(store);
    store.actions.setNetwork('offline');
    jest.advanceTimersByTime(60_000);
    expect(plan(store, id).status).toBe('searching');
    store.actions.setNetwork('normal');
    jest.advanceTimersByTime(1);
    expect(plan(store, id).status).toBe('proposed');
  });

  test('reiniciar borra todo y cancela lo pendiente', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    const id = search(store);
    await store.actions.reset();
    jest.advanceTimersByTime(60_000);
    expect(store.getState()).toMatchObject({ onboarding: 'pending', profile: null, plans: [], queue: [] });
    expect(storage.data[STORAGE_KEY]).not.toContain(id);
  });
});

describe('persistencia', () => {
  test('recupera el estado y retoma la búsqueda', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage });
    const id = search(first);
    await first.flush();
    first.destroy();
    jest.advanceTimersByTime(60_000);
    const second = await setup({ storage, withProfile: false });
    expect(second.getState().profile?.alias).toBe('vinilo rayado');
    expect(plan(second, id).status).toBe('proposed');
  });

  test('guarda solo, con demora', async () => {
    const storage = memoryStorage();
    await setup({ storage });
    await jest.advanceTimersByTimeAsync(300);
    expect(JSON.parse(storage.data[STORAGE_KEY]!)).toMatchObject({ version: VERSION, state: { onboarding: 'done' } });
  });

  test('la versión anterior, con fechas de ejemplo, se abre y conserva lo propio', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage });
    confirmed(first);
    first.actions.toggleSaved(gigId());
    first.actions.changeGig(gigId(), 'rescheduled');
    first.actions.blockPerson('p-garua');
    first.actions.updateDraft(draft());
    const own = first.actions.submitGig();
    if (own.status !== 'submitted') throw new Error(own.status);
    first.actions.toggleSaved(own.gigId);
    await first.flush();
    first.destroy();
    const saved = JSON.parse(storage.data[STORAGE_KEY]!);
    storage.data[STORAGE_KEY] = JSON.stringify({ ...saved, version: 1 });

    const second = await setup({ storage, withProfile: false });
    expect(second.getStartup()).toBe('ready');
    expect(second.getState()).toMatchObject({
      profile: { alias: 'vinilo rayado' }, plans: [], chats: [], gigChanges: {}, savedGigIds: [own.gigId], blockedIds: ['p-garua'],
    });
    second.tick();
  });

  test('un plan o una guardada de una fecha que ya no se publica no rompe nada', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage });
    confirmed(first);
    await first.flush();
    first.destroy();
    storage.data[STORAGE_KEY] = storage.data[STORAGE_KEY]!.replaceAll(gigId(), 'niceto-ya-no-esta');
    const second = await setup({ storage, withProfile: false });
    second.tick();
    expect(second.getStartup()).toBe('ready');
    expect(second.getState().plans).toMatchObject([{ status: 'ended' }]);
  });

  test.each(['{roto', 'null', '[]', '{"version":2}'])('dato corrupto %s: arranca limpio y lo aparta', async (text) => {
    const storage = memoryStorage({ [STORAGE_KEY]: text });
    const store = await setup({ storage, withProfile: false });
    expect(store.getStartup()).toBe('recovered');
    expect(store.getState().onboarding).toBe('pending');
    expect(storage.data[CORRUPT_KEY]).toBe(text);
    store.acknowledgeRecovery();
    expect(store.getStartup()).toBe('ready');
  });

  test.each(['{"version":99,"state":{}}', '{"version":99,"otra":1}'])('guardado por una versión más nueva %s: no lo toca', async (text) => {
    const storage = memoryStorage({ [STORAGE_KEY]: text });
    const store = await setup({ storage });
    expect(store.getStartup()).toBe('newer');
    store.actions.blockPerson(people[0]!.id);
    jest.advanceTimersByTime(60_000);
    store.tick();
    expect(await store.flush()).toBe(true);
    expect(storage.data).toEqual({ [STORAGE_KEY]: text });
  });

  test('descarta solo lo dañado', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage });
    const { chatId } = confirmed(first);
    first.actions.toggleSaved(gigId());
    await first.flush();
    first.destroy();
    const saved = JSON.parse(storage.data[STORAGE_KEY]!);
    saved.state.plans.push({ id: 3 }, { ...saved.state.plans[0], id: 'plan-900', chatId: 'no-existe' });
    saved.state.chats[0].messages.push({ text: 1 });
    saved.state.reports = 'x';
    saved.state.network = 'marte';
    saved.state.seq = 1;
    storage.data[STORAGE_KEY] = JSON.stringify(saved);
    const second = await setup({ storage, withProfile: false });
    expect(second.getState()).toMatchObject({ network: 'normal', reports: [], savedGigIds: [gigId()] });
    expect(second.getState().plans).toHaveLength(1);
    expect(second.actions.sendMessage(chatId, 'sigo acá').status).toBe('sent');
    const ids = second.getState().chats[0]!.messages.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('si no se puede escribir, la app sigue', async () => {
    const fail = async () => { throw new Error('lleno'); };
    const store = await setup({ storage: { getItem: async () => null, setItem: fail, removeItem: fail } });
    expect(store.getState().profile).not.toBeNull();
    await store.flush();
  });

  test('si no se puede leer, no toca lo guardado y deja reintentar', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage });
    first.actions.blockPerson('p-nube');
    await first.flush();
    first.destroy();
    const before = { ...storage.data };

    let failures = 2;
    const getItem = async (key: string) => {
      if (failures-- > 0) throw new Error('ocupado');
      return storage.getItem(key);
    };
    const second = await setup({ storage: { ...storage, getItem }, withProfile: false });
    expect(second.getStartup()).toBe('failed');
    await second.flush();
    expect(storage.data).toEqual(before);
    await second.hydrate();
    expect(second.getStartup()).toBe('ready');
    expect(second.getState().blockedIds).toEqual(['p-nube']);

    failures = 1;
    const third = await setup({ storage: { ...storage, getItem }, withProfile: false });
    expect(third.getStartup()).toBe('ready');
  });

  test('el alta a medio completar sobrevive y se borra al crear el perfil', async () => {
    const storage = memoryStorage();
    const first = await setup({ storage, withProfile: false });
    first.actions.saveSignup(1, { ...emptyForm, adult: true, ageRange: '25-34', alias: 'vini' });
    await first.flush();
    const second = await setup({ storage, withProfile: false });
    expect(second.getState().signup).toMatchObject({ step: 1, form: { alias: 'vini', frequency: null } });
    second.actions.saveProfile(profile);
    second.actions.saveSignup(3, emptyForm);
    expect(second.getState().signup).toBeNull();
  });
});
