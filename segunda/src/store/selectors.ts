import { STALE_AFTER, agendaGigs, agendaInfo } from '@/data/gigs';
import { personById } from '@/data/people';
import type { GenreId, Gig, Person } from '@/data/types';
import { dayKey, type DayKey } from '@/lib/dates';
import { fold } from '@/lib/text';
import { allGigs, findGig, gigPhase, hasOpenChat, isActive } from './engine';
import type { AppState, Chat, Message, Plan, ReportTarget } from './types';

export type Agenda = {
  /** offline conserva las fechas y pide mostrar OfflineBanner; error pide mostrar ErrorState */
  status: 'ready' | 'offline' | 'error';
  /** Solo los días con fechas, en orden */
  days: { key: DayKey; gigs: Gig[] }[];
  total: number;
};

/** Si ya no queda ninguna fecha publicada por venir, o si los datos son viejos. */
export function selectAgendaAge(now: number): { over: boolean; stale: boolean } {
  return {
    over: agendaGigs.every((g) => isOver(g, now)),
    stale: now - agendaInfo.fetchedAt > STALE_AFTER,
  };
}

/** Terminó, o empezó anoche: a esa hora ya nadie se suma. */
const isOver = (gig: Gig, now: number): boolean => {
  const phase = gigPhase(gig, now);
  return phase === 'past' || (phase === 'started' && gig.day < dayKey(now));
};

/** Quiénes tocan, o vacío si el nombre de la fecha ya lo dice. */
export const selectLineup = (gig: Gig): string[] =>
  gig.artists.length === 1 && fold(gig.artists[0]!) === fold(gig.name) ? [] : gig.artists;

/** Agenda pública: incluye las canceladas; nunca las pendientes, las rechazadas ni las que ya terminaron. Lo de anoche queda solo si hay un plan. */
export function selectAgenda(state: AppState, now: number, genre: GenreId | null = null): Agenda {
  if (state.network === 'error') return { status: 'error', days: [], total: 0 };
  const all = state.network === 'empty'
    ? []
    : allGigs(state).filter((g) => g.status === 'approved' || g.status === 'cancelled');
  const gigs = all
    .filter((g) => !isOver(g, now) || (gigPhase(g, now) === 'started' && selectPlanForGig(state, g.id) !== null))
    .filter((g) => !genre || g.genres.includes(genre))
    .sort((a, b) => a.startsAt - b.startsAt);
  const keys = new Set(gigs.map((g) => agendaDay(g, now)));
  return {
    status: state.network === 'offline' ? 'offline' : 'ready',
    days: [...keys].sort().map((key) => ({ key, gigs: gigs.filter((g) => agendaDay(g, now) === key) })),
    total: gigs.length,
  };
}

/** Lo de anoche que sigue en la agenda se lista bajo hoy. */
export const agendaDay = (gig: Gig, now: number): DayKey => {
  const today = dayKey(now);
  return gig.day < today ? today : gig.day;
};

export const selectGig = (state: AppState, id: string): Gig | null => findGig(state, id);

export const selectIsSaved = (state: AppState, gigId: string): boolean => state.savedGigIds.includes(gigId);

export function selectSavedGigs(state: AppState, now: number): Gig[] {
  return state.savedGigIds
    .map((id) => findGig(state, id))
    .filter((g): g is Gig => g !== null && gigPhase(g, now) !== 'past')
    .sort((a, b) => a.startsAt - b.startsAt);
}

export const selectOwnGigs = (state: AppState): Gig[] =>
  state.ownGigs.map((g) => findGig(state, g.id)!).sort((a, b) => a.startsAt - b.startsAt);

/** "Hay gente buscando" con 1 o 2, el número desde 3, null si no busca nadie. */
export function seekersLabel(state: AppState, gig: Gig): string | null {
  const mine = state.plans.some((p) => p.gigId === gig.id && isActive(p)) ? 1 : 0;
  const count = gig.baseSeekers + mine;
  if (count === 0) return null;
  return count < 3 ? 'Hay gente buscando' : `${count} buscan segunda`;
}

export const selectPlan = (state: AppState, id: string): Plan | null =>
  state.plans.find((p) => p.id === id) ?? null;

export const selectPlanForGig = (state: AppState, gigId: string): Plan | null =>
  state.plans.find((p) => p.gigId === gigId && isActive(p)) ?? null;

export function selectPlans(state: AppState): { active: Plan[]; past: Plan[] } {
  const at = (p: Plan) => findGig(state, p.gigId)?.startsAt ?? 0;
  return {
    active: state.plans.filter(isActive).sort((a, b) => at(a) - at(b)),
    past: state.plans.filter((p) => !isActive(p)).sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

const toPeople = (ids: string[]): Person[] =>
  ids.map(personById).filter((p): p is Person => p !== null);

/** Las personas de la propuesta en curso, o las del plan confirmado. */
export function selectPlanPeople(plan: Plan): Person[] {
  return toPeople(plan.proposal?.personIds ?? plan.memberIds);
}

/** Todas las personas con las que hubo contacto en este plan, para poder reportar después de salir o bloquear. */
export function selectReportablePeople(plan: Plan): Person[] {
  return toPeople([...new Set([...(plan.proposal?.personIds ?? []), ...plan.memberIds, ...plan.pastPersonIds])]);
}

export const selectPerson = (id: string): Person | null => personById(id);

/** Solo se reporta lo propio: planes, chats y mensajes que existen, y personas con las que hubo contacto. */
export function selectCanReport(state: AppState, target: ReportTarget): boolean {
  const plan = target.planId ? selectPlan(state, target.planId) : null;
  const chat = target.chatId ? selectChat(state, target.chatId) : null;
  if (target.planId && !plan) return false;
  if (target.chatId && (!chat || (plan && chat.planId !== plan.id))) return false;
  if (target.gigId && !findGig(state, target.gigId)) return false;
  if (target.personId) {
    const plans = plan ? [plan] : state.plans;
    const met = plans.some((p) => selectReportablePeople(p).some((person) => person.id === target.personId));
    if (!met && !(selectPerson(target.personId) && state.blockedIds.includes(target.personId))) return false;
  }
  if (!target.messageId) return true;
  const author = chat?.messages.find((m) => m.id === target.messageId)?.author;
  return typeof author === 'object' && (!target.personId || author.personId === target.personId);
}

export const selectBlockedPeople = (state: AppState): Person[] => toPeople(state.blockedIds);

/** Chats con acceso: abiertos, en pausa o archivados. Los cerrados no se listan ni se leen. */
export function selectChats(state: AppState): Chat[] {
  const last = (c: Chat) => c.messages.at(-1)?.at ?? c.createdAt;
  return state.chats.filter((c) => c.status !== 'closed').sort((a, b) => last(b) - last(a));
}

export const selectChat = (state: AppState, id: string): Chat | null =>
  state.chats.find((c) => c.id === id) ?? null;

/** Mensajes visibles: nada si el chat está cerrado, y nunca los de personas bloqueadas. */
export function selectMessages(state: AppState, chatId: string): Message[] {
  const chat = selectChat(state, chatId);
  if (!chat || chat.status === 'closed') return [];
  return chat.messages.filter(
    (m) => typeof m.author === 'string' || !state.blockedIds.includes(m.author.personId),
  );
}

export function selectUnread(state: AppState, chatId: string): number {
  const chat = selectChat(state, chatId);
  if (!chat) return 0;
  return selectMessages(state, chatId).filter((m) => typeof m.author !== 'string' && m.at > chat.lastReadAt).length;
}

export const selectTotalUnread = (state: AppState): number =>
  state.chats.reduce((total, chat) => total + selectUnread(state, chat.id), 0);

/** Propuestas que esperan una respuesta del usuario. */
export const selectPendingProposals = (state: AppState): Plan[] =>
  state.plans.filter((p) => p.status === 'proposed');

export const selectCanSearch = (state: AppState, gig: Gig, now: number): boolean =>
  gig.status === 'approved' && gigPhase(gig, now) === 'upcoming';

export const selectCanLeave = (state: AppState, plan: Plan): boolean =>
  isActive(plan) || hasOpenChat(state, plan);
