import type { Mode, Profile, ProfileForm, SubmissionDraft, Gig } from '@/data/types';
import type { ModerationReason } from '@/lib/moderation';

export type NetworkCondition = 'normal' | 'empty' | 'offline' | 'error';
export type OthersBehavior = 'accept' | 'decline';

export type PlanStatus =
  /** buscando; si stalled es true, no queda gente para proponer */
  | 'searching'
  /** hay una propuesta esperando la respuesta del usuario */
  | 'proposed'
  /** el usuario aceptó y falta que respondan otras personas */
  | 'waiting'
  /** aceptaron todos, chat abierto */
  | 'confirmed'
  /** el grupo quedó de a dos, chat en pausa hasta que acepten ambas partes */
  | 'paused'
  | 'ended';

export type EndReason =
  | 'cancelled'
  | 'left'
  | 'blocked'
  | 'dissolved'
  | 'expired'
  | 'done';

export type PlanNotice = 'proposal-dissolved' | 'group-changed' | 'pair-dissolved';

export type Proposal = {
  id: string;
  personIds: string[];
  acceptedIds: string[];
  createdAt: number;
};

export type Plan = {
  id: string;
  gigId: string;
  mode: Mode;
  status: PlanStatus;
  endReason: EndReason | null;
  stalled: boolean;
  notice: PlanNotice | null;
  proposal: Proposal | null;
  /** Otras personas del plan confirmado, sin incluir al usuario */
  memberIds: string[];
  /** Personas de propuestas anteriores o que ya no están; solo sirve para no repetirlas y para poder reportar */
  pastPersonIds: string[];
  /** En pausa: si el usuario ya aceptó seguir de a dos */
  pairAccepted: boolean;
  chatId: string | null;
  /** Horario con el que el usuario está de acuerdo. Si la fecha tiene otro, falta reconfirmar. */
  startsAt: number;
  createdAt: number;
  updatedAt: number;
};

export type MessageStatus =
  | 'sent'
  /** sin conexión: solo lo ve el autor, puede reintentar o descartar */
  | 'pending'
  /** retenido por la moderación simulada: no se entregó */
  | 'held';

export type Message = {
  id: string;
  author: 'me' | 'system' | { personId: string };
  text: string;
  at: number;
  status: MessageStatus;
};

export type ChatStatus = 'open' | 'paused' | 'closed' | 'archived';

export type Chat = {
  id: string;
  planId: string;
  gigId: string;
  status: ChatStatus;
  messages: Message[];
  createdAt: number;
  lastReadAt: number;
};

export type ReportCategory =
  | 'acoso' | 'agresion' | 'amenaza' | 'sexual' | 'estafa'
  | 'datos' | 'menor' | 'fecha-falsa' | 'otro';

export type ReportTarget = {
  kind: 'person' | 'message' | 'plan' | 'gig';
  personId?: string;
  messageId?: string;
  chatId?: string;
  planId?: string;
  gigId?: string;
};

export type Report = {
  id: string;
  target: ReportTarget;
  /** Descripción congelada al reportar: sigue siendo legible aunque se bloquee o se salga */
  summary: string;
  category: ReportCategory;
  text: string;
  at: number;
  status: 'queued' | 'recorded';
};

export type SimEvent = { at: number; planId: string } & (
  | { type: 'proposal' }
  | { type: 'response'; personId: string }
  | { type: 'pair-response' }
  | { type: 'message'; personId: string; text: string }
);

/** Lo que cambió en una fecha después de publicarse */
export type GigChange = { startsAt: number | null; cancelled: boolean };

export type AppState = {
  onboarding: 'pending' | 'skipped' | 'done';
  profile: Profile | null;
  savedGigIds: string[];
  ownGigs: Gig[];
  gigChanges: Record<string, GigChange>;
  draft: SubmissionDraft;
  plans: Plan[];
  chats: Chat[];
  blockedIds: string[];
  reports: Report[];
  chatNoticeAccepted: boolean;
  /** Alta de perfil a medio completar */
  signup: { step: number; form: ProfileForm } | null;
  /** La que vale para toda la app: un corte real del aparato tapa la elegida */
  network: NetworkCondition;
  /** La elegida en Condiciones de prueba; es la única que se guarda */
  chosenNetwork: NetworkCondition;
  others: OthersBehavior;
  queue: SimEvent[];
  seq: number;
};

export type Refusal = 'needs-profile' | 'offline' | 'error' | 'unavailable';

export type SendResult =
  | { status: 'sent' | 'pending'; messageId: string }
  | { status: 'held'; messageId: string; message: string }
  | { status: 'warn' | 'blocked'; reason: ModerationReason; message: string }
  | { status: 'rejected'; reason: 'closed' | 'paused' | 'empty' | 'too-long' | 'notice' | 'duplicate' };
