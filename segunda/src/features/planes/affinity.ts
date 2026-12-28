import { genres, labelOf } from '@/data/catalog';
import type { Arrival, Gig, Person, Profile } from '@/data/types';
import { fold } from '@/lib/text';

export function joinEs(items: string[]): string {
  const last = items.at(-1);
  if (!last || items.length === 1) return last ?? '';
  const and = /^(?:i(?!e)|hi(?!e|p))/.test(fold(last)) ? 'e' : 'y';
  return `${items.slice(0, -1).join(', ')} ${and} ${last}`;
}

const arrivalFacts: Record<Arrival, string> = {
  antes: 'Prefiere llegar un rato antes',
  puntual: 'Prefiere llegar a la hora del show',
  indistinto: 'Le da igual a qué hora llegar',
};

/** Datos concretos de por qué aparece esta persona, en orden de peso. */
export function affinityFacts(person: Person, profile: Profile | null, gig: Gig): string[] {
  const has = (list: string[], value: string) => list.some((item) => fold(item) === fold(value));
  const sharedBands = person.bands.filter((b) => has(profile?.bands ?? [], b));
  const otherBands = person.bands.filter((b) => !sharedBands.includes(b));
  const sharedGenres = person.genres.filter((g) => profile?.genres.includes(g));
  const playing = otherBands.filter((b) => has(gig.artists, b));
  const rest = otherBands.filter((b) => !playing.includes(b));

  const facts: string[] = [];
  const common = [...sharedBands, ...sharedGenres.map((g) => labelOf(genres, g).toLowerCase())];
  if (common.length > 0) facts.push(`En común: ${joinEs(common)}`);
  if (playing.length > 0) facts.push(`Escucha ${joinEs(playing)}, que toca en esta fecha`);
  if (rest.length > 0) facts.push(`${common.length + playing.length > 0 ? 'También escucha' : 'Escucha'} ${joinEs(rest)}`);
  const same = profile && person.arrival !== 'indistinto' && person.arrival === profile.preferences.arrival;
  facts.push(`${arrivalFacts[person.arrival]}${same ? ', como vos' : ''}`);
  return facts;
}

