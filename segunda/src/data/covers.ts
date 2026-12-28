import type { CoverId, GenreId } from './types';

// También lo importan los scripts con Node: nada de alias ni de imágenes acá.

type CoverOption = { value: CoverId; label: string; genres: GenreId[] };

/** La serie, en el orden de la hoja: primero las que sirven para cualquier fecha. */
export const coverOptions: CoverOption[] = [
  { value: 'publico', label: 'Público', genres: ['rock', 'punk'] },
  { value: 'banda', label: 'Banda', genres: ['indie', 'rock'] },
  { value: 'guitarra', label: 'Guitarra', genres: ['rock', 'indie'] },
  { value: 'voz', label: 'Voz', genres: ['pop', 'indie'] },
  { value: 'bateria', label: 'Batería', genres: ['rock', 'punk'] },
  { value: 'bajo', label: 'Bajo', genres: ['post-punk'] },
  { value: 'guitarraazul', label: 'Guitarra azul', genres: ['indie', 'shoegaze'] },
  { value: 'criolla', label: 'Guitarra criolla', genres: ['folk'] },
  { value: 'teclado', label: 'Teclado', genres: ['pop', 'indie'] },
  { value: 'grito', label: 'Grito', genres: ['punk'] },
  { value: 'salto', label: 'Salto', genres: ['punk'] },
  { value: 'amplificador', label: 'Amplificador', genres: ['rock', 'punk', 'experimental'] },
  { value: 'pedalera', label: 'Pedalera', genres: ['shoegaze', 'indie', 'experimental'] },
  { value: 'humo', label: 'Humo y luces', genres: ['shoegaze', 'post-punk'] },
  { value: 'sintetizador', label: 'Sintetizador', genres: ['electronica', 'post-punk', 'pop'] },
  { value: 'modular', label: 'Modular', genres: ['experimental', 'electronica'] },
  { value: 'cajaderitmos', label: 'Caja de ritmos', genres: ['electronica', 'hip-hop'] },
  { value: 'vinilo', label: 'Vinilo', genres: ['hip-hop', 'electronica'] },
  { value: 'microfono', label: 'Micrófono', genres: ['hip-hop'] },
  { value: 'casete', label: 'Casete', genres: ['experimental', 'indie'] },
  { value: 'pandereta', label: 'Pandereta', genres: ['folk', 'pop'] },
  { value: 'bombo', label: 'Bombo legüero', genres: ['folk'] },
];

export const coverIds: CoverId[] = coverOptions.map((option) => option.value);

export const isCoverId = (value: unknown): value is CoverId => coverIds.includes(value as CoverId);

const GENERAL: CoverId[] = ['publico', 'banda', 'guitarra'];

/** El primer género pesa más que los otros dos juntos, y desempata la que lo tiene como propio. */
function affinity(cover: CoverOption, genres: readonly GenreId[]): number {
  const own = cover.genres[0] === genres[0] ? 0.5 : 0;
  return genres.reduce((sum, genre, i) => sum + (cover.genres.includes(genre) ? 4 / 2 ** i : 0), own);
}

/** Las que muestran el género principal, de la más afín a la menos. Nunca una de otro género. */
export function coversFor(genres: readonly GenreId[]): CoverId[] {
  const main = genres[0];
  if (!main) return GENERAL;
  return coverOptions
    .filter((cover) => cover.genres.includes(main))
    .sort((a, b) => affinity(b, genres) - affinity(a, genres))
    .map((cover) => cover.value);
}

/** Para una fecha suelta: siempre la misma con la misma semilla, entre las más afines. */
export function pickCover(genres: readonly GenreId[], seed: number): CoverId {
  const options = coversFor(genres);
  const score = (id: CoverId) => affinity(coverOptions.find((cover) => cover.value === id)!, genres);
  const best = options.filter((id) => score(id) === score(options[0]!));
  return best[seed % best.length]!;
}

/** Fechas a cada lado en las que se evita repetir. */
const NEAR = 6;

type Slot = {
  genres: readonly GenreId[];
  /** Elegida a mano: no se discute */
  fixed?: CoverId;
  /** La de la vez anterior: sigue si todavía corresponde */
  previous?: string;
};

/** Una portada por fecha, en el orden de la agenda. */
export function assignCovers(slots: readonly Slot[]): CoverId[] {
  const result: (CoverId | null)[] = slots.map((slot) => slot.fixed ?? null);
  const nearest = (id: CoverId, at: number) =>
    Math.min(...result.map((other, i) => (other === id && i !== at ? Math.abs(i - at) : Infinity)));

  slots.forEach(({ genres, previous }, i) => {
    const kept = coversFor(genres).find((id) => id === previous);
    if (!result[i] && kept && nearest(kept, i) > 1) result[i] = kept;
  });
  slots.forEach(({ genres }, i) => {
    if (result[i]) return;
    const ranked = coversFor(genres).map((id, order) => {
      const distance = nearest(id, i);
      const uses = result.filter((other) => other === id).length;
      const cover = coverOptions.find((option) => option.value === id)!;
      return { id, order, crowding: Math.max(0, NEAR - distance + 1), value: affinity(cover, genres) - uses };
    });
    ranked.sort((a, b) => a.crowding - b.crowding || b.value - a.value || a.order - b.order);
    result[i] = ranked[0]!.id;
  });
  return result as CoverId[];
}
