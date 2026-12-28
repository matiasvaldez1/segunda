import { DAY, HOUR, instant, nightKey } from '@/lib/dates';
import { hash, plain } from '@/lib/text';
import { agenda as published } from './agenda.generated';
import { ticketSite } from '@/lib/ticket-url';
import { pickCover } from './covers';
import type { AgendaEntry, AgendaSource, CoverId, Gig } from './types';
import { venues } from './venues';

/** Cuánto se considera en curso una fecha después de empezar */
export const GIG_LENGTH = 6 * HOUR;
/** Pasado este tiempo, los datos se consideran viejos */
export const STALE_AFTER = 7 * DAY;

const sites: Record<AgendaSource, string> = {
  niceto: 'nicetoclub.com',
  konex: 'cckonex.org',
  livepass: 'livepass.com.ar',
};

function toGig(entry: AgendaEntry): Gig {
  const venue = venues.find((v) => v.id === entry.venueId);
  if (!venue) throw new Error(`Falta la sala ${entry.venueId}`);
  const startsAt = instant(entry.day, entry.time);
  return {
    id: entry.id,
    name: entry.name,
    artists: entry.artists,
    venue,
    startsAt,
    day: nightKey(startsAt),
    genres: entry.genres,
    image: { kind: 'cover', key: entry.cover },
    source: 'agenda',
    status: entry.status === 'cancelled' ? 'cancelled' : 'approved',
    baseSeekers: hash(entry.id) % 9,
    ticketUrl: entry.ticketUrl,
    origin: {
      site: sites[entry.source],
      url: entry.sourceUrl,
      fetchedAt: Date.parse(entry.fetchedAt),
      ...(entry.fromFlyer ? { details: 'del flyer' } : entry.fromTicketPage ? { details: `de la ficha en ${ticketSite(entry.ticketUrl)}` } : {}),
    },
    ...(entry.minAge ? { minAge: entry.minAge } : {}),
    ...(entry.note ? { note: entry.note } : {}),
    ...(entry.price ? { price: entry.price } : {}),
    ...(entry.status && entry.status !== 'cancelled' ? { notice: entry.status } : {}),
  };
}

// Las pruebas usan una agenda fija; el paquete final no la incluye.
const entries: AgendaEntry[] = process.env.EXPO_PUBLIC_AGENDA === 'fixture'
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  ? (require('./agenda.fixture') as typeof import('./agenda.fixture')).agenda
  : published;

/** Todas las fechas publicadas, también las que ya pasaron, en orden. */
export const agendaGigs: readonly Gig[] = entries.map(toGig).sort((a, b) => a.startsAt - b.startsAt);

const byId = new Map(agendaGigs.map((gig) => [gig.id, gig]));

export const agendaGigById = (id: string): Gig | null => byId.get(id) ?? null;

/** Portada para una fecha cargada a mano: la de la primera banda que ya está en la agenda, una de sus géneros si comparte fecha, o una general según la semilla. */
export function suggestCover(name: string, artists: readonly string[], seed: number): CoverId {
  for (const act of [...artists, ...name.split(/[,+]/)].map(plain).filter(Boolean)) {
    const [known] = agendaGigs
      .filter((gig) => [gig.name, ...gig.artists].some((other) => plain(other) === act))
      // En una fecha de varias, los géneros pueden ser los de otra banda.
      .sort((a, b) => a.artists.length - b.artists.length);
    if (known?.artists.length === 1 && known.image?.kind === 'cover') return known.image.key;
    if (known) return pickCover(known.genres, hash(act));
  }
  return pickCover([], seed);
}

export const agendaInfo = {
  sites: [...new Set(agendaGigs.flatMap((gig) => gig.origin?.site ?? []))],
  fetchedAt: Math.max(0, ...agendaGigs.map((gig) => gig.origin?.fetchedAt ?? 0)),
  lastDay: agendaGigs.at(-1)?.day ?? null,
};
