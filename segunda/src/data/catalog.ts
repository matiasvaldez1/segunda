import type { AgeRange, Arrival, AvatarId, Frequency, GenreId, Mode } from './types';

type Option<T extends string> = { value: T; label: string; hint?: string };

export const genres: Option<GenreId>[] = [
  { value: 'indie', label: 'Indie' },
  { value: 'post-punk', label: 'Post punk' },
  { value: 'shoegaze', label: 'Shoegaze' },
  { value: 'punk', label: 'Punk' },
  { value: 'folk', label: 'Folk' },
  { value: 'electronica', label: 'Electrónica' },
  { value: 'hip-hop', label: 'Hip hop' },
  { value: 'experimental', label: 'Experimental' },
  { value: 'rock', label: 'Rock' },
  { value: 'pop', label: 'Pop' },
];

export const ageRanges: Option<AgeRange>[] = [
  { value: '18-24', label: '18 a 24' },
  { value: '25-34', label: '25 a 34' },
  { value: '35-44', label: '35 a 44' },
  { value: '45+', label: '45 o más' },
];

export const ageLabel = (range: AgeRange): string =>
  range === '45+' ? '45 años o más' : `${labelOf(ageRanges, range)} años`;

export const frequencies: Option<Frequency>[] = [
  { value: 'poco', label: 'Cada tanto' },
  { value: 'mensual', label: 'Una o dos veces por mes' },
  { value: 'semanal', label: 'Casi todas las semanas' },
];

export const modes: Option<Mode>[] = [
  { value: 'group', label: 'En grupo', hint: 'De 3 a 6 personas.' },
  { value: 'one', label: 'Con una persona', hint: 'Coordinan entre los dos.' },
];

export const arrivals: Option<Arrival>[] = [
  { value: 'antes', label: 'Un rato antes' },
  { value: 'puntual', label: 'A la hora del show' },
  { value: 'indistinto', label: 'Me da igual' },
];

export const avatars: Option<AvatarId>[] = [
  { value: 'fantasma', label: 'Fantasma' },
  { value: 'casete', label: 'Casete' },
  { value: 'gato', label: 'Gato' },
  { value: 'ampli', label: 'Amplificador' },
  { value: 'polilla', label: 'Polilla' },
  { value: 'pulpo', label: 'Pulpo' },
  { value: 'cactus', label: 'Cactus' },
  { value: 'hongo', label: 'Hongo' },
  { value: 'radio', label: 'Radio' },
  { value: 'vinilo', label: 'Vinilo' },
];

export function labelOf<T extends string>(options: Option<T>[], value: T): string {
  return options.find((o) => o.value === value)?.label ?? value;
}
