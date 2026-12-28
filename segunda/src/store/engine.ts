import { GIG_LENGTH, agendaGigById, agendaGigs, suggestCover } from '@/data/gigs';
import { people, personById } from '@/data/people';
import type {
  AgeRange, CoverId, Gig, GigPhase, Mode, ProfileErrors, ProfileInput, Profile, SubmissionDraft, SubmissionErrors,
} from '@/data/types';
import { isInCaba, isListed, sameComplex, sameVenue } from '@/data/venues';
import { DAY, HOUR, addDays, dayKey, formatDateTime, instant, nightKey } from '@/lib/dates';
import { aliasError, moderate, publicTextError } from '@/lib/moderation';
import { fold, hasLetterOrNumber, hasVisibleText, hash, overlaps, tokens } from '@/lib/text';
import { normalizeTicketUrl } from '@/lib/ticket-url';
import type {
  AppState, Chat, EndReason, Message, NetworkCondition, Plan, PlanNotice, Refusal, Report, ReportCategory,
  ReportTarget, SendResult, SimEvent,
} from './types';

export const SIM = {
  proposalMs: 3500,
  nextProposalMs: 5000,
  responseMs: 1400,
  greetingMs: 1800,
  replyMs: 2600,
  pairMs: 2500,
} as const;

export const MAX_MESSAGE = 500;
export const MAX_REPORT_TEXT = 500;
export { GIG_LENGTH };
const SAME_GIG = 6 * HOUR;
/** Entre la apertura de puertas y el show */
const DOORS = 2 * HOUR;
const ARCHIVE_AFTER = DAY;
const DELETE_AFTER = 30 * DAY;
const DOUBLE_TAP = 900;

export const emptyDraft: SubmissionDraft = {
  imageUri: null,
  imageRatio: null,
  cover: null,
  name: '',
  venue: null,
  startsAt: null,
  lineup: '',
  ticketUrl: '',
  replacesId: null,
};

export const initialState: AppState = {
  onboarding: 'pending',
  profile: null,
  savedGigIds: [],
  ownGigs: [],
  gigChanges: {},
  draft: emptyDraft,
  plans: [],
  chats: [],
  blockedIds: [],
  reports: [],
  chatNoticeAccepted: false,
  signup: null,
  network: 'normal',
  chosenNetwork: 'normal',
  others: 'accept',
  queue: [],
  seq: 1,
};

type Step<R> = { state: AppState; result: R };
const step = <R>(state: AppState, result: R): Step<R> => ({ state, result });

export const isActive = (plan: Plan) => plan.status !== 'ended';

/** El chat sigue abierto hasta 24 h después de la fecha, aunque el plan ya haya terminado. */
export function hasOpenChat(state: AppState, plan: Plan): boolean {
  const chat = state.chats.find((c) => c.id === plan.chatId);
  return chat?.status === 'open' || chat?.status === 'paused';
}

function withChange(state: AppState, gig: Gig): Gig {
  const change = state.gigChanges[gig.id];
  if (!change) return gig;
  const startsAt = change.startsAt ?? gig.startsAt;
  return { ...gig, startsAt, day: nightKey(startsAt), status: change.cancelled ? 'cancelled' : gig.status };
}

export function findGig(state: AppState, id: string): Gig | null {
  const gig = state.ownGigs.find((g) => g.id === id) ?? agendaGigById(id);
  return gig && withChange(state, gig);
}

/** Fechas de la agenda y propias, con sus cambios aplicados. */
export function allGigs(state: AppState): Gig[] {
  return [...agendaGigs, ...state.ownGigs].map((g) => withChange(state, g));
}

export function gigPhase(gig: Gig, now: number): GigPhase {
  if (now < gig.startsAt) return 'upcoming';
  return now < gig.startsAt + GIG_LENGTH ? 'started' : 'past';
}

function patchPlan(state: AppState, id: string, patch: Partial<Plan>, now: number): AppState {
  return {
    ...state,
    plans: state.plans.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)),
  };
}

function patchChat(state: AppState, id: string, patch: (chat: Chat) => Chat): AppState {
  return { ...state, chats: state.chats.map((c) => (c.id === id ? patch(c) : c)) };
}

function dropEvents(state: AppState, planId: string): AppState {
  return { ...state, queue: state.queue.filter((e) => e.planId !== planId) };
}

function enqueue(state: AppState, ...events: SimEvent[]): AppState {
  return { ...state, queue: [...state.queue, ...events] };
}

function addMessage(
  state: AppState, chatId: string, author: Message['author'], text: string, now: number,
  status: Message['status'] = 'sent',
): Step<string> {
  const id = `m${state.seq}`;
  const message: Message = { id, author, text, at: now, status };
  return step(
    patchChat({ ...state, seq: state.seq + 1 }, chatId, (c) => ({ ...c, messages: [...c.messages, message] })),
    id,
  );
}

const union = (...lists: string[][]) => [...new Set(lists.flat())];
const networkRefusal = (state: AppState): Refusal | null =>
  state.network === 'offline' || state.network === 'error' ? state.network : null;

// Perfil

export function validateProfile(input: ProfileInput): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!input.adult) errors.adult = 'Segunda es para mayores de 18.';
  const alias = aliasError(input.alias);
  if (alias) errors.alias = alias;
  if (input.bands.filter((b) => b.trim()).length > 5) errors.bands = 'Elegí hasta 5 bandas.';
  if (input.genres.length === 0) errors.genres = 'Elegí al menos un género.';
  return errors;
}

export function saveProfile(state: AppState, input: ProfileInput): Step<{ ok: true } | { ok: false; errors: ProfileErrors }> {
  const errors = validateProfile(input);
  if (Object.keys(errors).length > 0) return step(state, { ok: false, errors });
  const seen = new Set<string>();
  const bands = input.bands
    .map((b) => b.trim())
    .filter((b) => b && !seen.has(fold(b)) && seen.add(fold(b)));
  const profile: Profile = { ...input, adult: true, alias: input.alias.trim(), bands };
  return step({ ...state, profile, onboarding: 'done', signup: null }, { ok: true });
}

export function skipOnboarding(state: AppState): AppState {
  return state.onboarding === 'pending' ? { ...state, onboarding: 'skipped' } : state;
}

// Fechas guardadas

export function toggleSaved(state: AppState, gigId: string, saved?: boolean): AppState {
  const has = state.savedGigIds.includes(gigId);
  const want = saved ?? !has;
  if (want === has || (want && !findGig(state, gigId))) return state;
  return {
    ...state,
    savedGigIds: want ? [...state.savedGigIds, gigId] : state.savedGigIds.filter((id) => id !== gigId),
  };
}

// Búsqueda y propuestas

/** Planes activos en otras fechas de esa misma noche. */
export function plansSameNight(state: AppState, gig: Gig): Plan[] {
  return state.plans.filter((p) => {
    if (!isActive(p) || p.gigId === gig.id) return false;
    const other = findGig(state, p.gigId);
    return other?.day === gig.day && other.status !== 'cancelled';
  });
}

const AGES: AgeRange[] = ['18-24', '25-34', '35-44', '45+'];

function candidates(state: AppState, plan: Plan): string[] {
  const { profile } = state;
  const gig = findGig(state, plan.gigId);
  if (!profile || !gig) return [];
  const bands = profile.bands.map(fold);
  const score = (id: string) => {
    const p = personById(id)!;
    return (
      p.bands.filter((b) => bands.includes(fold(b))).length * 4 +
      p.genres.filter((g) => gig.genres.includes(g)).length * 2 +
      p.genres.filter((g) => profile.genres.includes(g)).length +
      (p.arrival === profile.preferences.arrival ? 1 : 0)
    );
  };
  const busy = plansSameNight(state, gig).flatMap((p) => p.proposal?.personIds ?? p.memberIds);
  return people
    .filter((p) => !state.blockedIds.includes(p.id) && !plan.pastPersonIds.includes(p.id) && !busy.includes(p.id))
    .filter(
      (p) =>
        !profile.preferences.similarAge ||
        Math.abs(AGES.indexOf(p.ageRange) - AGES.indexOf(profile.ageRange)) <= 1,
    )
    .map((p) => p.id)
    .sort((a, b) => score(b) - score(a) || hash(plan.gigId + a) - hash(plan.gigId + b));
}

type StartResult = { ok: true; planId: string } | { ok: false; reason: Refusal };

/** La parte del servidor: no depende de la conexión del teléfono. */
function openSearch(state: AppState, gigId: string, mode: Mode, now: number): Step<StartResult> {
  if (!state.profile) return step(state, { ok: false, reason: 'needs-profile' });
  const existing = state.plans.find((p) => p.gigId === gigId && isActive(p));
  if (existing) return step(state, { ok: true, planId: existing.id });
  const gig = findGig(state, gigId);
  if (!gig || gig.status !== 'approved' || gigPhase(gig, now) !== 'upcoming') {
    return step(state, { ok: false, reason: 'unavailable' });
  }

  const id = `plan-${state.seq}`;
  // Quien ya compartió un chat para esta misma fecha no vuelve a aparecer.
  const previous = state.plans
    .filter((p) => p.gigId === gigId && p.chatId)
    .flatMap((p) => [...p.memberIds, ...p.pastPersonIds]);
  const plan: Plan = {
    id, gigId, mode,
    status: 'searching',
    endReason: null,
    stalled: false,
    notice: null,
    proposal: null,
    memberIds: [],
    pastPersonIds: union(previous),
    pairAccepted: false,
    chatId: null,
    startsAt: gig.startsAt,
    createdAt: now,
    updatedAt: now,
  };
  return step(
    enqueue({ ...state, seq: state.seq + 1, plans: [...state.plans, plan] }, {
      type: 'proposal', planId: id, at: now + SIM.proposalMs,
    }),
    { ok: true, planId: id },
  );
}

export function startSearch(state: AppState, gigId: string, mode: Mode, now: number): Step<StartResult> {
  const next = openSearch(state, gigId, mode, now);
  const refusal = networkRefusal(state);
  return refusal && next.state !== state ? step(state, { ok: false, reason: refusal }) : next;
}

function endPlan(state: AppState, plan: Plan, endReason: EndReason, now: number): AppState {
  let next = dropEvents(state, plan.id);
  next = patchPlan(next, plan.id, {
    status: 'ended',
    endReason,
    stalled: false,
    pastPersonIds: union(plan.pastPersonIds, plan.proposal?.personIds ?? []),
    proposal: null,
    pairAccepted: false,
  }, now);
  if (plan.chatId && endReason !== 'done') {
    next = patchChat(next, plan.chatId, (c) => ({ ...c, status: 'closed' }));
  }
  return next;
}

export const isSearching = (plan: Plan): boolean => ['searching', 'proposed', 'waiting'].includes(plan.status);

/** false si ya no había una búsqueda que cancelar, por ejemplo porque el plan se confirmó. */
export function cancelSearch(state: AppState, planId: string, now: number): Step<boolean> {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || !isSearching(plan)) return step(state, false);
  return step(endPlan(state, plan, 'cancelled', now), true);
}

function backToSearch(state: AppState, plan: Plan, notice: PlanNotice | null, now: number): AppState {
  const next = patchPlan(dropEvents(state, plan.id), plan.id, {
    status: 'searching',
    stalled: false,
    notice,
    pastPersonIds: union(plan.pastPersonIds, plan.proposal?.personIds ?? []),
    proposal: null,
  }, now);
  return enqueue(next, { type: 'proposal', planId: plan.id, at: now + SIM.nextProposalMs });
}

function propose(state: AppState, plan: Plan, now: number): AppState {
  const pool = candidates(state, plan);
  const wanted = plan.mode === 'one' ? 1 : 2 + (hash(plan.gigId + state.seq) % 4);
  const minimum = plan.mode === 'one' ? 1 : 2;
  if (pool.length < minimum) return patchPlan(state, plan.id, { stalled: true, notice: null }, now);
  return patchPlan({ ...state, seq: state.seq + 1 }, plan.id, {
    status: 'proposed',
    stalled: false,
    notice: null,
    proposal: { id: `prop-${state.seq}`, personIds: pool.slice(0, wanted), acceptedIds: [], createdAt: now },
  }, now);
}

export function acceptProposal(
  state: AppState, planId: string, now: number,
): Step<{ ok: true } | { ok: false; reason: Refusal }> {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return step(state, { ok: false, reason: 'unavailable' });
  if (plan.status === 'waiting' || plan.status === 'confirmed') return step(state, { ok: true });
  if (plan.status !== 'proposed' || !plan.proposal) return step(state, { ok: false, reason: 'unavailable' });
  const refusal = networkRefusal(state);
  if (refusal) return step(state, { ok: false, reason: refusal });
  const events = plan.proposal.personIds.map(
    (personId, i): SimEvent => ({ type: 'response', planId, personId, at: now + SIM.responseMs * (i + 1) }),
  );
  return step(enqueue(patchPlan(state, planId, { status: 'waiting', startsAt: findGig(state, plan.gigId)?.startsAt ?? plan.startsAt }, now), ...events), { ok: true });
}

/** false si esa propuesta ya no está en juego. Una propuesta nueva no se rechaza con la respuesta a la anterior. */
export function declineProposal(state: AppState, planId: string, proposalId: string, now: number): Step<boolean> {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || plan.proposal?.id !== proposalId) return step(state, false);
  return step(backToSearch(state, plan, null, now), true);
}

export function dismissNotice(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  return plan?.notice ? patchPlan(state, planId, { notice: null }, now) : state;
}

const GREETINGS = ['Buenas, ¿cómo va?', 'Hola. ¿Nos encontramos en la puerta?', 'Hola, qué bueno que salió.'];
const REPLIES = [
  'Dale, me sirve.',
  'Bien. Nos vemos en la entrada.',
  'Yo puedo estar un rato antes.',
  'Perfecto, cualquier cosa aviso por acá.',
  'Sí, ningún problema.',
  'Buenísimo. Nunca los vi en vivo.',
];

function confirm(state: AppState, plan: Plan, now: number): AppState {
  if (plan.chatId || !plan.proposal) return state;
  const chatId = `chat-${plan.id}`;
  const memberIds = plan.proposal.personIds;
  const chat: Chat = {
    id: chatId, planId: plan.id, gigId: plan.gigId, status: 'open', messages: [], createdAt: now, lastReadAt: now,
  };
  let next = patchPlan({ ...state, chats: [...state.chats, chat] }, plan.id, {
    status: 'confirmed', memberIds, proposal: null, chatId,
  }, now);
  next = addMessage(next, chatId, 'system', 'Aceptaron todos. Ya pueden coordinar.', now).state;
  return enqueue(next, {
    type: 'message',
    planId: plan.id,
    personId: memberIds[0]!,
    text: GREETINGS[hash(plan.id) % GREETINGS.length]!,
    at: now + SIM.greetingMs,
  });
}

// Grupo que cambia, salida y bloqueo

function removeMember(state: AppState, plan: Plan, personId: string, now: number): AppState {
  const memberIds = plan.memberIds.filter((id) => id !== personId);
  const pastPersonIds = union(plan.pastPersonIds, [personId]);
  let next: AppState = {
    ...state,
    queue: state.queue.filter((e) => e.planId !== plan.id || !('personId' in e) || e.personId !== personId),
  };
  if (memberIds.length === 0) {
    return endPlan(patchPlan(next, plan.id, { memberIds, pastPersonIds }, now), { ...plan, memberIds, pastPersonIds }, 'dissolved', now);
  }
  next = patchPlan(next, plan.id, { memberIds, pastPersonIds, notice: 'group-changed' }, now);
  if (!plan.chatId) return next;
  if (memberIds.length > 1) {
    return addMessage(next, plan.chatId, 'system', `El grupo cambió. Ahora son ${memberIds.length + 1}.`, now).state;
  }
  next = dropEvents(next, plan.id);
  next = patchPlan(next, plan.id, { status: 'paused', pairAccepted: false }, now);
  next = patchChat(next, plan.chatId, (c) => ({ ...c, status: 'paused' }));
  return addMessage(next, plan.chatId, 'system', 'El grupo cambió y quedaron dos. El chat está en pausa.', now).state;
}

export function continueAsPair(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || plan.status !== 'paused' || plan.pairAccepted) return state;
  return enqueue(patchPlan(state, planId, { pairAccepted: true }, now), {
    type: 'pair-response', planId, at: now + SIM.pairMs,
  });
}

export function leavePlan(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || (!isActive(plan) && !hasOpenChat(state, plan))) return state;
  return endPlan(state, plan, isSearching(plan) ? 'cancelled' : 'left', now);
}

/** Simula que otra persona sale. Solo para la pantalla de condiciones de prueba. */
export function simulateMemberLeaves(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || (plan.status !== 'confirmed' && plan.status !== 'paused')) return state;
  const personId = plan.memberIds.at(-1);
  return personId ? removeMember(state, plan, personId, now) : state;
}

export function blockPerson(state: AppState, personId: string, now: number): AppState {
  if (state.blockedIds.includes(personId) || !personById(personId)) return state;
  let next: AppState = { ...state, blockedIds: [...state.blockedIds, personId] };
  for (const plan of state.plans.filter((p) => isActive(p) || hasOpenChat(state, p))) {
    if (plan.proposal?.personIds.includes(personId)) {
      next = backToSearch(next, plan, null, now);
    } else if (plan.memberIds.includes(personId)) {
      next = plan.memberIds.length === 1
        ? endPlan(next, plan, 'blocked', now)
        : !isActive(plan) && plan.memberIds.length === 2
          ? endPlan(next, plan, 'dissolved', now)
          : removeMember(next, plan, personId, now);
    }
  }
  return next;
}

// Chat

export function sendMessage(
  state: AppState, chatId: string, raw: string, now: number, confirmed = false,
): Step<SendResult> {
  const chat = state.chats.find((c) => c.id === chatId);
  const reject = (reason: Extract<SendResult, { status: 'rejected' }>['reason']) =>
    step<SendResult>(state, { status: 'rejected', reason });
  if (!chat) return reject('closed');
  if (chat.status === 'paused') return reject('paused');
  if (chat.status !== 'open') return reject('closed');
  if (!state.chatNoticeAccepted) return reject('notice');
  const text = raw.trim();
  if (!hasVisibleText(text)) return reject('empty');
  if (text.length > MAX_MESSAGE) return reject('too-long');
  const own = chat.messages.filter((m) => m.author === 'me');
  const last = own.at(-1);
  if (last && last.text === text && now - last.at < DOUBLE_TAP) return reject('duplicate');

  const gig = findGig(state, chat.gigId);
  const check = moderate(text, { recentOwn: own.map((m) => m.text), venueAddress: gig?.venue.address });
  if (check.verdict === 'block') return step(state, { status: 'blocked', reason: check.reason, message: check.message });
  if (check.verdict === 'hold') {
    const held = addMessage(state, chatId, 'me', text, now, 'held');
    return step(held.state, { status: 'held', messageId: held.result, message: check.message });
  }
  if (check.verdict === 'warn' && !confirmed) {
    return step(state, { status: 'warn', reason: check.reason, message: check.message });
  }
  if (networkRefusal(state)) {
    const pending = addMessage(state, chatId, 'me', text, now, 'pending');
    return step(pending.state, { status: 'pending', messageId: pending.result });
  }
  const sent = addMessage(state, chatId, 'me', text, now);
  // Una respuesta amable a un mensaje advertido no tendría sentido.
  const next = check.verdict === 'ok' ? scheduleReply(sent.state, chat.planId, now) : sent.state;
  return step(next, { status: 'sent', messageId: sent.result });
}

function scheduleReply(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan || plan.memberIds.length === 0) return state;
  if (state.queue.some((e) => e.type === 'message' && e.planId === planId)) return state;
  const h = hash(`${planId}${state.seq}`);
  return enqueue(state, {
    type: 'message',
    planId,
    personId: plan.memberIds[h % plan.memberIds.length]!,
    text: REPLIES[state.seq % REPLIES.length]!,
    at: now + SIM.replyMs,
  });
}

/** Simula que llega un mensaje fuera de lugar. Solo para la pantalla de condiciones de prueba. */
export function simulateBadMessage(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  const chat = state.chats.find((c) => c.id === plan?.chatId);
  const personId = plan?.memberIds[0];
  if (chat?.status !== 'open' || !personId) return state;
  return addMessage(state, chat.id, { personId }, 'Antes de ir mandame una foto en bolas.', now).state;
}

export function retryMessage(state: AppState, chatId: string, messageId: string, now: number): Step<boolean> {
  const chat = state.chats.find((c) => c.id === chatId);
  const message = chat?.messages.find((m) => m.id === messageId);
  if (!chat || chat.status !== 'open' || message?.status !== 'pending' || networkRefusal(state)) return step(state, false);
  const next = patchChat(state, chatId, (c) => ({
    ...c,
    messages: [...c.messages.filter((m) => m.id !== messageId), { ...message, status: 'sent' as const, at: now }],
  }));
  const kind = moderate(message.text, { venueAddress: findGig(state, chat.gigId)?.venue.address }).verdict === 'ok';
  return step(kind ? scheduleReply(next, chat.planId, now) : next, true);
}

/** Descarta un mensaje propio que nunca se entregó. */
export function discardMessage(state: AppState, chatId: string, messageId: string): AppState {
  return patchChat(state, chatId, (c) => ({
    ...c,
    messages: c.messages.filter((m) => m.id !== messageId || m.author !== 'me' || m.status === 'sent'),
  }));
}

export function markRead(state: AppState, chatId: string, now: number): AppState {
  const chat = state.chats.find((c) => c.id === chatId);
  if (!chat || !chat.messages.some((m) => m.at > chat.lastReadAt)) return state;
  return patchChat(state, chatId, (c) => ({ ...c, lastReadAt: now }));
}

// Reportes

function describeTarget(state: AppState, target: ReportTarget): string {
  const plan = state.plans.find((p) => p.id === target.planId);
  const chat = state.chats.find((c) => c.id === target.chatId);
  const gig = findGig(state, target.gigId ?? plan?.gigId ?? chat?.gigId ?? '');
  const alias = target.personId ? personById(target.personId)?.alias : undefined;
  const message = chat?.messages.find((m) => m.id === target.messageId);
  const quote = message && (
    moderate(message.text, { venueAddress: gig?.venue.address }).verdict === 'ok'
      ? `“${message.text.slice(0, 140)}”`
      : 'mensaje oculto'
  );
  return [alias, quote, gig?.name].filter(Boolean).join(' · ') || 'Reporte';
}

export function submitReport(
  state: AppState, target: ReportTarget, category: ReportCategory, text: string, now: number,
): Step<string> {
  const clean = text.trim().slice(0, MAX_REPORT_TEXT);
  const key = JSON.stringify([target.kind, target.personId, target.messageId, target.chatId, target.planId, target.gigId]);
  const same = state.reports.find(
    (r) =>
      r.category === category && r.text === clean &&
      JSON.stringify([r.target.kind, r.target.personId, r.target.messageId, r.target.chatId, r.target.planId, r.target.gigId]) === key,
  );
  if (same) return step(state, same.id);
  const report: Report = {
    id: `rep-${state.seq}`,
    target,
    summary: describeTarget(state, target),
    category,
    text: clean,
    at: now,
    status: networkRefusal(state) ? 'queued' : 'recorded',
  };
  return step({ ...state, seq: state.seq + 1, reports: [report, ...state.reports] }, report.id);
}

/** Suma a `state` los bloqueos y reportes de `from` que le falten. */
export function keepSafety(state: AppState, from: AppState, now: number): AppState {
  const key = (r: Report) => JSON.stringify([r.target, r.category, r.text, r.at]);
  const known = new Set(state.reports.map(key));
  const lost = from.reports.filter((r) => !known.has(key(r)));
  const next = from.blockedIds.reduce((s, id) => blockPerson(s, id, now), state);
  if (lost.length === 0) return next;
  return {
    ...next,
    seq: next.seq + lost.length,
    reports: [...lost.map((r, i) => ({ ...r, id: `rep-${next.seq + i}` })), ...next.reports],
  };
}

// Alta comunitaria

export type SubmitResult =
  | { status: 'submitted'; gigId: string }
  | { status: 'invalid'; errors: SubmissionErrors }
  /** Ya existe igual: ofrecer sumarse a gigId */
  | { status: 'duplicate'; gigId: string }
  /** Se parece a gigId: preguntar, y si es otra reenviar con { confirmDistinct: true } */
  | { status: 'maybe-duplicate'; gigId: string }
  | { status: 'refused'; reason: Refusal };

const MAX_NAME = 80;
const MAX_LINEUP = 200;
const NO_LETTERS = 'Usá al menos una letra o un número.';
const MAX_DAYS_AHEAD = 365;

/** Último momento que se puede cargar. Más lejos casi siempre es un año mal escrito. */
export const lastSubmittable = (now: number): number => instant(addDays(dayKey(now), MAX_DAYS_AHEAD), '23:59');

export function validateSubmission(draft: SubmissionDraft, now: number): SubmissionErrors {
  const errors: SubmissionErrors = {};
  const nameError = publicTextError(draft.name);
  const lineupError = publicTextError(draft.lineup);
  if (draft.name.trim().length < 3) errors.name = 'Escribí el nombre de la fecha.';
  else if (draft.name.trim().length > MAX_NAME) errors.name = `Usá hasta ${MAX_NAME} caracteres.`;
  else if (!hasLetterOrNumber(draft.name)) errors.name = NO_LETTERS;
  else if (nameError) errors.name = nameError;
  if (!draft.venue) errors.venue = 'Elegí el lugar.';
  else if (draft.venue.name.trim().length < 3) errors.venue = 'Escribí el nombre del lugar.';
  else if (!hasLetterOrNumber(draft.venue.name)) errors.venue = 'El nombre del lugar necesita al menos una letra o un número.';
  else if (!isInCaba(draft.venue.lat, draft.venue.lng)) errors.venue = 'Por ahora solo hay fechas en CABA.';
  if (!draft.startsAt) errors.startsAt = 'Elegí día y hora.';
  else if (draft.startsAt <= now) errors.startsAt = 'Elegí un horario que no haya pasado.';
  else if (draft.startsAt > lastSubmittable(now)) errors.startsAt = 'Elegí una fecha dentro de los próximos 12 meses.';
  // Sin contar los espacios que se agregan al volver a abrirla para corregir.
  if (splitLineup(draft.lineup).join(',').length > MAX_LINEUP) errors.lineup = `Usá hasta ${MAX_LINEUP} caracteres.`;
  else if (lineupError) errors.lineup = lineupError;
  if (draft.ticketUrl.trim() && !normalizeTicketUrl(draft.ticketUrl)) {
    errors.ticketUrl = 'Revisá el enlace. Tiene que ser una página web.';
  }
  return errors;
}

/** Mientras no se apruebe, quien la cargó puede corregirla. */
export const isEditable = (gig: Gig): boolean => gig.status === 'pending' || gig.status === 'rejected';

export function findDuplicate(
  state: AppState, draft: SubmissionDraft,
): { gig: Gig; certain: boolean } | null {
  if (!draft.venue || !draft.startsAt) return null;
  const { venue, startsAt } = draft;
  const day = nightKey(startsAt);
  const name = fold(draft.name);
  const words = tokens(draft.name);
  const pool = allGigs(state).filter(
    (g) =>
      (g.day === day || Math.abs(g.startsAt - startsAt) <= SAME_GIG) && g.status !== 'rejected' && !(g.id === draft.replacesId && isEditable(g)) &&
      (sameVenue(g.venue, venue) || sameComplex(g.venue, venue) || !isListed(g.venue) || !isListed(venue)),
  );
  const here = pool.filter((g) => sameVenue(g.venue, venue));
  const named = here.filter((g) => fold(g.name) === name);
  const running = named.filter((g) => g.status !== 'cancelled');
  const identical = running.find((g) => g.startsAt === startsAt);
  if (identical) return { gig: identical, certain: true };
  // A otra hora puede ser otra función, y una cancelada puede haberse vuelto a programar: se pregunta.
  const alike = running[0] ?? named[0];
  if (alike) return { gig: alike, certain: false };
  const acts = [draft.name, ...draft.lineup.split(',')];
  const sharesAct = (g: Gig) => [g.name, ...g.artists].some((known) => acts.some((act) => overlaps(known, act)));
  const similar =
    here.find(sharesAct) ??
    // En la sala de al lado, o si un lugar se marcó a mano y el punto puede estar corrido, solo cuentan el nombre y los artistas.
    pool.find(sharesAct) ??
    here.find((g) => tokens(g.name).some((t) => words.includes(t)) || Math.abs(g.startsAt - startsAt) <= DOORS);
  return similar ? { gig: similar, certain: false } : null;
}

const splitLineup = (lineup: string): string[] => lineup.split(',').map((a) => a.trim()).filter(Boolean);

/** La que lleva la fecha si no hay imagen: la elegida o la sugerida. */
export const draftCover = (state: AppState): CoverId =>
  state.draft.cover ?? suggestCover(state.draft.name, splitLineup(state.draft.lineup), state.ownGigs.length);

export function submitGig(
  state: AppState, now: number, options: { confirmDistinct?: boolean } = {},
): Step<SubmitResult> {
  const { draft } = state;
  if (!state.profile) return step(state, { status: 'refused', reason: 'needs-profile' });
  const errors = validateSubmission(draft, now);
  if (Object.keys(errors).length > 0) return step(state, { status: 'invalid', errors });
  const refusal = networkRefusal(state);
  if (refusal) return step(state, { status: 'refused', reason: refusal });
  const duplicate = findDuplicate(state, draft);
  if (duplicate?.certain) return step(state, { status: 'duplicate', gigId: duplicate.gig.id });
  if (duplicate && !options.confirmDistinct) return step(state, { status: 'maybe-duplicate', gigId: duplicate.gig.id });

  const rejected = state.ownGigs.filter((g) => g.status === 'rejected');
  // Volver a cargar igual una rechazada la reenvía, no crea otra.
  const corrected = state.ownGigs.find((g) => g.id === draft.replacesId && isEditable(g)) ?? rejected.find((g) =>
    fold(g.name) === fold(draft.name) && g.startsAt === draft.startsAt && sameVenue(g.venue, draft.venue!));
  const id = corrected?.id ?? `own-${state.seq}`;
  const name = draft.name.trim();
  const lineup = splitLineup(draft.lineup);
  const ticketUrl = normalizeTicketUrl(draft.ticketUrl);
  const gig: Gig = {
    id,
    name,
    artists: lineup.length > 0 ? lineup : [name],
    venue: draft.venue!,
    startsAt: draft.startsAt!,
    day: nightKey(draft.startsAt!),
    genres: [],
    image: draft.imageUri
      ? { kind: 'uri', uri: draft.imageUri, cover: draftCover(state), ...(draft.imageRatio ? { ratio: draft.imageRatio } : {}) }
      : { kind: 'cover', key: draftCover(state) },
    source: 'own',
    status: 'pending',
    baseSeekers: 0,
    alsoSeeking: true,
    ...(ticketUrl ? { ticketUrl } : {}),
  };
  return step(
    {
      ...state,
      seq: state.seq + 1,
      ownGigs: [...state.ownGigs.filter((g) => g.id !== id), gig],
      draft: emptyDraft,
    },
    { status: 'submitted', gigId: id },
  );
}

/** Simula la revisión. Solo para la pantalla de condiciones de prueba. */
export function resolveSubmission(
  state: AppState, gigId: string, status: 'approved' | 'rejected', now: number,
): AppState {
  const gig = state.ownGigs.find((g) => g.id === gigId);
  if (!gig || gig.status !== 'pending') return state;
  const next: AppState = {
    ...state,
    ownGigs: state.ownGigs.map((g) =>
      g.id === gigId
        ? { ...g, status, ...(status === 'rejected' ? { rejectionReason: 'No pudimos confirmar el lugar. Revisalo y volvé a enviarla.' } : {}) }
        : g,
    ),
  };
  if (status === 'rejected' || !gig.alsoSeeking) return next;
  return openSearch(next, gigId, state.profile?.preferences.mode ?? 'group', now).state;
}

/** Borra una fecha propia pendiente y su corrección a medio hacer. false si ya no estaba pendiente. */
export function withdrawGig(state: AppState, gigId: string): Step<boolean> {
  if (!state.ownGigs.some((g) => g.id === gigId && g.status === 'pending')) return step(state, false);
  return step({
    ...state,
    ownGigs: state.ownGigs.filter((g) => g.id !== gigId),
    savedGigIds: state.savedGigIds.filter((id) => id !== gigId),
    draft: state.draft.replacesId === gigId ? emptyDraft : state.draft,
  }, true);
}

export function editSubmission(state: AppState, gigId: string): AppState {
  const gig = state.ownGigs.find((g) => g.id === gigId && isEditable(g));
  // Si ya se estaba corrigiendo, quedan los cambios guardados.
  if (!gig || state.draft.replacesId === gigId) return state;
  return {
    ...state,
    draft: {
      imageUri: gig.image?.kind === 'uri' ? gig.image.uri : null,
      imageRatio: gig.image?.kind === 'uri' ? gig.image.ratio ?? null : null,
      cover: gig.image?.kind === 'cover' ? gig.image.key : gig.image ? gig.image.cover ?? null : suggestCover(gig.name, gig.artists, hash(gig.id)),
      name: gig.name,
      venue: gig.venue,
      startsAt: gig.startsAt,
      lineup: gig.artists.length === 1 && gig.artists[0] === gig.name ? '' : gig.artists.join(', '),
      ticketUrl: gig.ticketUrl ?? '',
      replacesId: gig.id,
    },
  };
}

// Cambios en una fecha publicada

export const needsReconfirm = (plan: Plan, gig: Gig): boolean =>
  isActive(plan) && gig.status !== 'cancelled' && gig.startsAt !== plan.startsAt;

export function reconfirmPlan(state: AppState, planId: string, now: number): AppState {
  const plan = state.plans.find((p) => p.id === planId);
  const gig = plan && findGig(state, plan.gigId);
  return plan && gig && needsReconfirm(plan, gig) ? patchPlan(state, planId, { startsAt: gig.startsAt }, now) : state;
}

/** Simula que la sala corre la fecha una hora o la cancela. Solo para la pantalla de condiciones de prueba. */
export function changeGig(state: AppState, gigId: string, kind: 'rescheduled' | 'cancelled', now: number): AppState {
  const gig = findGig(state, gigId);
  if (gig?.status !== 'approved' || gigPhase(gig, now) !== 'upcoming') return state;
  const cancelled = kind === 'cancelled';
  const startsAt = cancelled ? gig.startsAt : gig.startsAt + HOUR;
  let next: AppState = { ...state, gigChanges: { ...state.gigChanges, [gigId]: { startsAt, cancelled } } };
  for (const plan of state.plans.filter((p) => p.gigId === gigId && isActive(p))) {
    if (cancelled && plan.proposal) {
      next = patchPlan(dropEvents(next, plan.id), plan.id, {
        status: 'searching', proposal: null, pastPersonIds: union(plan.pastPersonIds, plan.proposal.personIds),
      }, now);
    }
    if (plan.chatId) {
      const text = cancelled ? 'Se canceló la fecha.' : `Cambió el horario. Ahora es ${formatDateTime(startsAt).toLowerCase()}.`;
      next = addMessage(next, plan.chatId, 'system', text, now).state;
    }
  }
  return next;
}

// Condiciones y paso del tiempo

export function setNetwork(state: AppState, chosenNetwork: NetworkCondition, cut = false): AppState {
  const next: AppState = { ...state, chosenNetwork, network: cut ? 'offline' : chosenNetwork };
  if (networkRefusal(next) || !state.reports.some((r) => r.status === 'queued')) return next;
  return { ...next, reports: state.reports.map((r) => (r.status === 'queued' ? { ...r, status: 'recorded' } : r)) };
}

/** Aplica si el aparato está sin internet, sin tocar lo elegido en Condiciones de prueba. */
export function withCut(state: AppState, cut: boolean): AppState {
  const next = setNetwork(state, state.chosenNetwork, cut);
  return next.network === state.network && next.reports === state.reports ? state : next;
}

function runEvent(state: AppState, event: SimEvent, now: number): AppState {
  const plan = state.plans.find((p) => p.id === event.planId);
  if (!plan || !isActive(plan)) return state;
  if (event.type !== 'message' && findGig(state, plan.gigId)?.status === 'cancelled') return state;
  switch (event.type) {
    case 'proposal':
      return plan.status === 'searching' ? propose(state, plan, now) : state;
    case 'response': {
      if (plan.status !== 'waiting' || !plan.proposal?.personIds.includes(event.personId)) return state;
      const acceptedIds = union(plan.proposal.acceptedIds, [event.personId]);
      const complete = acceptedIds.length === plan.proposal.personIds.length;
      if (complete && state.others === 'decline') return backToSearch(state, plan, 'proposal-dissolved', now);
      const proposal = { ...plan.proposal, acceptedIds };
      const next = patchPlan(state, plan.id, { proposal }, now);
      return complete ? confirm(next, { ...plan, proposal }, now) : next;
    }
    case 'pair-response': {
      if (plan.status !== 'paused' || !plan.pairAccepted || !plan.chatId) return state;
      if (state.others === 'decline') return endPlan(patchPlan(state, plan.id, { notice: 'pair-dissolved' }, now), plan, 'dissolved', now);
      const next = patchPlan(state, plan.id, { status: 'confirmed', mode: 'one', pairAccepted: false, notice: null }, now);
      return addMessage(
        patchChat(next, plan.chatId, (c) => ({ ...c, status: 'open' })),
        plan.chatId, 'system', 'Aceptaron seguir de a dos.', now,
      ).state;
    }
    case 'message': {
      const chat = state.chats.find((c) => c.id === plan.chatId);
      if (chat?.status !== 'open' || !plan.memberIds.includes(event.personId)) return state;
      return addMessage(state, chat.id, { personId: event.personId }, event.text, now).state;
    }
  }
}

function expire(state: AppState, now: number): AppState {
  let next = state;
  for (const plan of state.plans.filter(isActive)) {
    const gig = findGig(state, plan.gigId);
    const phase = gig ? gigPhase(gig, now) : 'past';
    if (['searching', 'proposed', 'waiting'].includes(plan.status)) {
      if (phase !== 'upcoming') next = endPlan(next, plan, 'expired', now);
    } else if (phase === 'past') {
      next = endPlan(next, plan, 'done', now);
    }
  }
  const ended = new Set(next.plans.filter((p) => !isActive(p)).map((p) => p.id));
  const chats = next.chats.flatMap((chat) => {
    const end = (findGig(next, chat.gigId)?.startsAt ?? 0) + GIG_LENGTH;
    if (now > end + ARCHIVE_AFTER + DELETE_AFTER) return [];
    const stuck = chat.status === 'paused' && ended.has(chat.planId);
    if (stuck || ((chat.status === 'open' || chat.status === 'paused') && now > end + ARCHIVE_AFTER)) {
      return [{ ...chat, status: 'archived' as const }];
    }
    return [chat];
  });
  const changed = chats.length !== next.chats.length || chats.some((c, i) => c !== next.chats[i]);
  if (!changed) return next;
  const ids = new Set(chats.map((c) => c.id));
  return { ...next, chats, plans: next.plans.map((p) => (p.chatId && !ids.has(p.chatId) ? { ...p, chatId: null } : p)) };
}

/** Aplica vencimientos y eventos simulados cuyo momento ya llegó. Sin conexión, los eventos esperan. */
export function advance(state: AppState, now: number): AppState {
  let next = expire(state, now);
  if (networkRefusal(next)) return next;
  for (;;) {
    const due = next.queue.filter((e) => e.at <= now).sort((a, b) => a.at - b.at)[0];
    if (!due) return next;
    next = runEvent({ ...next, queue: next.queue.filter((e) => e !== due) }, due, now);
  }
}

export function nextEventAt(state: AppState): number | null {
  if (networkRefusal(state) || state.queue.length === 0) return null;
  return Math.min(...state.queue.map((e) => e.at));
}
