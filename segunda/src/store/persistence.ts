import type { Gig, Profile, ProfileForm } from '@/data/types';
import { ageRanges, arrivals, avatars, frequencies, genres } from '@/data/catalog';
import { isCoverId } from '@/data/covers';
import { normalizeTicketUrl } from '@/lib/ticket-url';
import { emptyDraft, initialState } from './engine';
import type { AppState, Chat, GigChange, Message, Plan, Report, SimEvent } from './types';

export const STORAGE_KEY = 'segunda:state';
export const CORRUPT_KEY = 'segunda:state:corrupt';
export const VERSION = 2;

export type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  /** Solo en web: lo guardado se comparte entre pestañas y se lee y escribe en el momento. */
  shared?: {
    read(): string | null;
    write(text: string): void;
    subscribe(listener: (text: string) => void): () => void;
  };
};

/** Hasta qué acción de cada pestaña incluye lo guardado. */
export type Seen = Record<string, number>;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const oneOf = <T extends string>(...values: T[]) => (v: unknown): v is T => values.includes(v as T);
const isRatio = (v: unknown): v is number => isNum(v) && v > 0;
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const inOptions = (options: { value: string }[], v: unknown) => options.some((o) => o.value === v);
const list = <T>(v: unknown, guard: (x: unknown) => x is T): T[] => (Array.isArray(v) ? v.filter(guard) : []);

const isNetwork = oneOf('normal', 'empty', 'offline', 'error');
const isMode = oneOf('one', 'group');

function isProfile(v: unknown): v is Profile {
  return (
    isObj(v) && v.adult === true && isStr(v.alias) && inOptions(avatars, v.avatarId) &&
    inOptions(ageRanges, v.ageRange) && inOptions(frequencies, v.frequency) && strings(v.bands) &&
    strings(v.genres) && v.genres.every((g) => inOptions(genres, g)) && isObj(v.preferences) &&
    isMode(v.preferences.mode) && isBool(v.preferences.similarAge) && inOptions(arrivals, v.preferences.arrival)
  );
}

function isSignup(v: unknown): v is { step: number; form: ProfileForm } {
  if (!isObj(v) || !isNum(v.step) || !isObj(v.form)) return false;
  const { form } = v;
  return (
    Number.isInteger(v.step) && v.step >= 0 && v.step <= 3 && isBool(form.adult) && isStr(form.bandDraft) &&
    isProfile({ ...form, adult: true, ageRange: form.ageRange ?? '18-24', frequency: form.frequency ?? 'poco' })
  );
}

function isVenue(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isStr(v.name) && isStr(v.address) && isStr(v.area) && isNum(v.lat) && isNum(v.lng);
}

function isGig(v: unknown): v is Gig {
  return (
    isObj(v) && isStr(v.id) && isStr(v.name) && strings(v.artists) && strings(v.genres) && isVenue(v.venue) &&
    (v.ticketUrl === undefined || (isStr(v.ticketUrl) && normalizeTicketUrl(v.ticketUrl) === v.ticketUrl)) &&
    isNum(v.startsAt) && isStr(v.day) && isNum(v.baseSeekers) && v.source === 'own' &&
    oneOf('approved', 'pending', 'rejected')(v.status) &&
    (v.image === null || (isObj(v.image) && (v.image.kind === 'cover' ||
      (v.image.kind === 'uri' && isStr(v.image.uri) && (v.image.ratio === undefined || isRatio(v.image.ratio))))))
  );
}

/** Una portada que ya no existe no hace perder la fecha: vuelve a la sugerida. */
function withKnownCover(gig: Gig): Gig {
  if (gig.image?.kind === 'cover') return isCoverId(gig.image.key) ? gig : { ...gig, image: null };
  if (gig.image?.cover === undefined || isCoverId(gig.image.cover)) return gig;
  const { cover: _, ...image } = gig.image;
  return { ...gig, image };
}

function isGigChange(v: unknown): v is GigChange {
  return isObj(v) && (v.startsAt === null || isNum(v.startsAt)) && isBool(v.cancelled);
}

function isPlan(v: unknown): v is Plan {
  return (
    isObj(v) && isStr(v.id) && isStr(v.gigId) && isMode(v.mode) &&
    oneOf('searching', 'proposed', 'waiting', 'confirmed', 'paused', 'ended')(v.status) &&
    (v.endReason === null || isStr(v.endReason)) && (v.notice === null || isStr(v.notice)) &&
    isBool(v.stalled) && isBool(v.pairAccepted) && strings(v.memberIds) && strings(v.pastPersonIds) &&
    (v.chatId === null || isStr(v.chatId)) && isNum(v.startsAt) && isNum(v.createdAt) && isNum(v.updatedAt) &&
    (v.proposal === null ||
      (isObj(v.proposal) && isStr(v.proposal.id) && strings(v.proposal.personIds) &&
        strings(v.proposal.acceptedIds) && isNum(v.proposal.createdAt))) &&
    ((v.status === 'proposed' || v.status === 'waiting') === (v.proposal !== null))
  );
}

function isMessage(v: unknown): v is Message {
  return (
    isObj(v) && isStr(v.id) && isStr(v.text) && isNum(v.at) && oneOf('sent', 'pending', 'held')(v.status) &&
    (v.author === 'me' || v.author === 'system' || (isObj(v.author) && isStr(v.author.personId)))
  );
}

function isChat(v: unknown): v is Chat {
  return (
    isObj(v) && isStr(v.id) && isStr(v.planId) && isStr(v.gigId) && isNum(v.createdAt) && isNum(v.lastReadAt) &&
    oneOf('open', 'paused', 'closed', 'archived')(v.status) && Array.isArray(v.messages)
  );
}

function isReport(v: unknown): v is Report {
  return (
    isObj(v) && isStr(v.id) && isStr(v.summary) && isStr(v.category) && isStr(v.text) && isNum(v.at) &&
    oneOf('queued', 'recorded')(v.status) && isObj(v.target) && isStr(v.target.kind)
  );
}

function isEvent(v: unknown): v is SimEvent {
  if (!isObj(v) || !isNum(v.at) || !isStr(v.planId)) return false;
  if (v.type === 'proposal' || v.type === 'pair-response') return true;
  if (v.type === 'response') return isStr(v.personId);
  return v.type === 'message' && isStr(v.personId) && isStr(v.text);
}

/** Descarta solo lo que no se entiende y repara referencias cruzadas. */
export function sanitize(raw: unknown): AppState {
  if (!isObj(raw)) return initialState;
  const profile = isProfile(raw.profile) ? raw.profile : null;
  const chats = list(raw.chats, isChat).map((c) => ({ ...c, messages: list(c.messages, isMessage) }));
  const plans = list(raw.plans, isPlan).filter(
    (p) => (p.status !== 'confirmed' && p.status !== 'paused') || chats.some((c) => c.id === p.chatId),
  );
  const planIds = new Set(plans.map((p) => p.id));
  const queue = list(raw.queue, isEvent).filter((e) => planIds.has(e.planId));
  for (const p of plans) {
    const has = queue.some((e) => e.planId === p.id && (e.type === 'proposal' || e.type === 'response'));
    if (p.status === 'searching' && !p.stalled && !has) queue.push({ type: 'proposal', planId: p.id, at: 0 });
    if (p.status === 'waiting' && !has) {
      p.proposal!.personIds.forEach((personId) => queue.push({ type: 'response', planId: p.id, personId, at: 0 }));
    }
    if (p.status === 'paused' && p.pairAccepted && !queue.some((e) => e.planId === p.id && e.type === 'pair-response')) {
      queue.push({ type: 'pair-response', planId: p.id, at: 0 });
    }
  }
  const d = isObj(raw.draft) ? raw.draft : {};
  const network = isNetwork(raw.network) ? raw.network : 'normal';
  const onboarding = profile ? 'done' : raw.onboarding === 'skipped' ? 'skipped' : 'pending';
  return {
    onboarding,
    profile,
    savedGigIds: [...new Set(list(raw.savedGigIds, isStr))],
    ownGigs: list(raw.ownGigs, isGig).map(withKnownCover),
    gigChanges: Object.fromEntries(
      Object.entries(isObj(raw.gigChanges) ? raw.gigChanges : {}).filter((e): e is [string, GigChange] => isGigChange(e[1])),
    ),
    draft: {
      ...emptyDraft,
      imageUri: isStr(d.imageUri) ? d.imageUri : null,
      imageRatio: isRatio(d.imageRatio) ? d.imageRatio : null,
      cover: isCoverId(d.cover) ? d.cover : null,
      name: isStr(d.name) ? d.name : '',
      venue: isVenue(d.venue) ? (d.venue as Gig['venue']) : null,
      startsAt: isNum(d.startsAt) ? d.startsAt : null,
      lineup: isStr(d.lineup) ? d.lineup : '',
      ticketUrl: isStr(d.ticketUrl) ? d.ticketUrl : '',
      replacesId: isStr(d.replacesId) ? d.replacesId : null,
    },
    plans,
    chats: chats.filter((c) => planIds.has(c.planId)),
    blockedIds: [...new Set(list(raw.blockedIds, isStr))],
    reports: list(raw.reports, isReport),
    chatNoticeAccepted: raw.chatNoticeAccepted === true,
    signup: !profile && isSignup(raw.signup) ? raw.signup : null,
    network,
    chosenNetwork: network,
    others: raw.others === 'decline' ? 'decline' : 'accept',
    queue,
    seq: nextSeq(raw),
  };
}

function nextSeq(raw: Obj): number {
  const ids = [...JSON.stringify(raw).matchAll(/"id":"(?:m|plan-|prop-|rep-|own-)(\d+)"/g)].map((m) => Number(m[1]));
  return Math.max(isNum(raw.seq) ? Math.floor(raw.seq) : 1, 1, ...ids.map((n) => n + 1));
}

// Cada cambio incompatible suma una entrada: migrations[1] lleva de la versión 1 a la 2.
const migrations: Record<number, (state: unknown) => unknown> = {
  1: dropExampleGigs,
};

// Hasta la versión 1 la agenda era de ejemplo y sus fechas ya no existen.
const EXAMPLE_GIG = /^(?:perras-on-the-beach|cable-pelado|fin-del-mundo|turno-noche|bb-asul-dum-chica|feli-colina|wild-nothing|lote-baldio|barbi-recanati)-\d{4}-\d{2}-\d{2}$/;

function dropExampleGigs(raw: unknown): unknown {
  if (!isObj(raw)) return raw;
  const isExample = (id: unknown) => isStr(id) && EXAMPLE_GIG.test(id);
  const keep = (items: unknown) => (Array.isArray(items) ? items.filter((item) => !isObj(item) || !isExample(item.gigId)) : []);
  return {
    ...raw,
    savedGigIds: Array.isArray(raw.savedGigIds) ? raw.savedGigIds.filter((id) => !isExample(id)) : [],
    gigChanges: isObj(raw.gigChanges) ? Object.fromEntries(Object.entries(raw.gigChanges).filter(([id]) => !isExample(id))) : {},
    plans: keep(raw.plans),
    chats: keep(raw.chats),
  };
}

/** Lo guardó una versión más nueva de la app: no está dañado y no hay que tocarlo. */
export class NewerVersionError extends Error {}

/** Falla si no se entiende. Sin `seen`, lo guardó una versión que no distinguía pestañas. */
export function decode(text: string): { state: AppState; seen?: Seen } {
  const envelope: unknown = JSON.parse(text);
  if (!isObj(envelope) || !isNum(envelope.version)) throw new Error('formato');
  if (envelope.version > VERSION) throw new NewerVersionError();
  if (!isObj(envelope.state)) throw new Error('formato');
  let raw: unknown = envelope.state;
  for (let v = envelope.version; v < VERSION; v++) {
    const migrate = migrations[v];
    if (!migrate) throw new Error('migracion');
    raw = migrate(raw);
  }
  const seen = isObj(envelope.seen)
    ? Object.fromEntries(Object.entries(envelope.seen).filter((e): e is [string, number] => isNum(e[1])))
    : undefined;
  return { state: sanitize(raw), seen };
}

/** Si el almacenamiento no responde o lo guardó una versión más nueva, rechaza sin tocar nada. */
export async function load(storage: Storage): Promise<{ state: AppState; seen?: Seen; recovered: boolean }> {
  const text = await storage.getItem(STORAGE_KEY).catch(() => storage.getItem(STORAGE_KEY));
  if (text === null) return { state: initialState, recovered: false };
  try {
    return { ...decode(text), recovered: false };
  } catch (error) {
    if (error instanceof NewerVersionError) throw error;
    try {
      await storage.setItem(CORRUPT_KEY, text);
      await storage.removeItem(STORAGE_KEY);
    } catch {
      // Sin almacenamiento la app sigue en memoria.
    }
    return { state: initialState, recovered: true };
  }
}

/** El corte real del aparato no se guarda: solo la condición elegida. */
export function serialize({ chosenNetwork, ...state }: AppState, seen?: Seen): string {
  return JSON.stringify({ version: VERSION, state: { ...state, network: chosenNetwork }, seen });
}
