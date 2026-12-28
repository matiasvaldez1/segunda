import { addDays, dayKey, dayParts, formatClock } from '@/lib/dates';
import { moderate, type ModerationReason } from '@/lib/moderation';
import type { ChatStatus, Message, NetworkCondition } from '@/store';

export const isIncoming = (m: Message): m is Message & { author: { personId: string } } =>
  typeof m.author !== 'string';

const hiddenReasons: Record<ModerationReason, string> = {
  sexual: 'Puede tener contenido sexual.',
  insult: 'Puede ser ofensivo.',
  threat: 'Puede ser una amenaza.',
  link: 'Tiene un enlace.',
  phone: 'Parece tener un teléfono.',
  contact: 'Parece tener un contacto de otra red.',
  address: 'Parece tener una dirección particular.',
  repeated: 'Es un mensaje repetido.',
};

export function hiddenReason(message: Message, venueAddress?: string): string | null {
  if (!isIncoming(message)) return null;
  const check = moderate(message.text, { venueAddress });
  return check.verdict === 'ok' ? null : hiddenReasons[check.reason];
}

/** Por qué un mensaje sin enviar no se puede reintentar, o null si se puede. */
export function unsentReason(status: ChatStatus, network: NetworkCondition): string | null {
  if (status === 'paused') return 'No se envió. El chat está en pausa.';
  if (status !== 'open') return 'No se envió. El chat ya está archivado.';
  return network === 'offline' ? 'Sin enviar. Vas a poder reintentar con conexión.' : null;
}

export function chatDay(at: number, now: number): string {
  const key = dayKey(at);
  const today = dayKey(now);
  if (key === today) return 'Hoy';
  if (key === addDays(today, -1)) return 'Ayer';
  const p = dayParts(key);
  return `${p.weekdayShort} ${p.day}`;
}

export const chatTime = (at: number, now: number) => (dayKey(at) === dayKey(now) ? formatClock(at) : chatDay(at, now));

const CLUSTER = 5 * 60_000;

const authorOf = (m: Message) => (typeof m.author === 'string' ? m.author : m.author.personId);

export function sameCluster(a: Message | undefined, b: Message | undefined): boolean {
  return Boolean(
    a && b && authorOf(a) === authorOf(b) && Math.abs(a.at - b.at) < CLUSTER && dayKey(a.at) === dayKey(b.at),
  );
}
