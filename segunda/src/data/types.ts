import type { DayKey } from '@/lib/dates';

export type AvatarId =
  | 'fantasma' | 'casete' | 'gato' | 'ampli' | 'polilla'
  | 'pulpo' | 'cactus' | 'hongo' | 'radio' | 'vinilo';

export type AgeRange = '18-24' | '25-34' | '35-44' | '45+';
export type Mode = 'one' | 'group';
export type Frequency = 'poco' | 'mensual' | 'semanal';
export type Arrival = 'antes' | 'puntual' | 'indistinto';

export type GenreId =
  | 'indie' | 'post-punk' | 'shoegaze' | 'punk' | 'folk'
  | 'electronica' | 'hip-hop' | 'experimental' | 'rock' | 'pop';

export type Preferences = {
  mode: Mode;
  /** true: solo propuestas del mismo rango de edad o de uno contiguo */
  similarAge: boolean;
  arrival: Arrival;
};

export type Profile = {
  adult: true;
  alias: string;
  avatarId: AvatarId;
  ageRange: AgeRange;
  bands: string[];
  genres: GenreId[];
  frequency: Frequency;
  preferences: Preferences;
};

export type ProfileInput = Omit<Profile, 'adult'> & { adult: boolean };

/** El alta mientras se completa: lo obligatorio puede faltar y puede haber una banda a medio escribir. */
export type ProfileForm = Omit<ProfileInput, 'ageRange' | 'frequency'> & {
  ageRange: AgeRange | null;
  frequency: Frequency | null;
  bandDraft: string;
};

export type ProfileErrors = Partial<Record<keyof ProfileInput, string>>;

/** Persona inventada. Solo aparece dentro de una propuesta, un plan o un chat propios. */
export type Person = {
  id: string;
  alias: string;
  avatarId: AvatarId;
  /** Fondo propio si otra persona usa el mismo avatar */
  avatarColor?: string;
  ageRange: AgeRange;
  bands: string[];
  genres: GenreId[];
  arrival: Arrival;
};

export type Venue = {
  id: string;
  name: string;
  address: string;
  area: string;
  lat: number;
  lng: number;
};

export type GigStatus = 'approved' | 'pending' | 'rejected' | 'cancelled';

export type Gig = {
  id: string;
  name: string;
  artists: string[];
  venue: Venue;
  startsAt: number;
  day: DayKey;
  genres: GenreId[];
  /** Portada propia (assets/tapas) o URI elegida por el usuario, con su ancho sobre alto. Si hay flyer (flyers.generated.ts), reemplaza a la portada. null: propias viejas sin portada elegida; se saca del id. */
  image: { kind: 'cover'; key: CoverId } | { kind: 'uri'; uri: string; ratio?: number; cover?: CoverId } | null;
  source: 'agenda' | 'own';
  status: GigStatus;
  /** Interesados simulados, sin contar al usuario. Mostrar siempre con seekersLabel(). */
  baseSeekers: number;
  rejectionReason?: string;
  /** En las propias: quien la cargó busca segunda. Falta o es false solo en algunas viejas. */
  alsoSeeking?: boolean;
  /** Página de venta, ya validada con normalizeTicketUrl */
  ticketUrl?: string;
  /** Solo si la fuente lo informa */
  minAge?: number;
  /** Precio más bajo en pesos, con el cargo incluido */
  price?: number;
  notice?: GigNotice;
  /** De dónde salió, en las fechas de la agenda */
  origin?: { site: string; url: string; fetchedAt: number; details?: string };
  /** Lo que no coincide entre las fuentes */
  note?: string;
};

export type GigNotice = 'sold_out' | 'postponed' | 'rescheduled';

export type CoverId =
  | 'amplificador' | 'bajo' | 'banda' | 'bateria' | 'bombo' | 'cajaderitmos' | 'casete' | 'criolla' | 'grito' | 'guitarra'
  | 'guitarraazul' | 'humo' | 'microfono' | 'modular' | 'pandereta' | 'pedalera' | 'publico' | 'salto' | 'sintetizador'
  | 'teclado' | 'vinilo' | 'voz';

export type AgendaSource = 'niceto' | 'konex' | 'livepass';

/** Una fecha tal como la deja npm run agenda. Lo que la fuente no informa falta, no se completa. */
export type AgendaEntry = {
  id: string;
  source: AgendaSource;
  externalId: string;
  sourceUrl: string;
  ticketUrl: string;
  fetchedAt: string;
  name: string;
  /** Vacío si la fuente no dice quiénes tocan */
  artists: string[];
  venueId: string;
  day: DayKey;
  time: string;
  genres: GenreId[];
  cover: CoverId;
  minAge?: number;
  price?: number;
  status?: 'cancelled' | GigNotice;
  /** Los artistas o la edad se cargaron a mano desde la ficha de entradas */
  fromTicketPage?: true;
  /** Los artistas se cargaron a mano desde el flyer */
  fromFlyer?: true;
  /** Lo que no coincide entre las fuentes */
  note?: string;
};

export type GigPhase = 'upcoming' | 'started' | 'past';

export type SubmissionDraft = {
  /** Opcional: sin imagen se usa la portada */
  imageUri: string | null;
  /** Ancho sobre alto de la imagen */
  imageRatio: number | null;
  /** null: la que sugiere draftCover. Si hay imagen, gana la imagen. */
  cover: CoverId | null;
  name: string;
  venue: Venue | null;
  startsAt: number | null;
  /** Bandas separadas por comas, opcional */
  lineup: string;
  /** Opcional */
  ticketUrl: string;
  /** Id de una fecha propia rechazada que se está corrigiendo */
  replacesId: string | null;
};

export type SubmissionErrors = Partial<Record<'name' | 'venue' | 'startsAt' | 'lineup' | 'ticketUrl', string>>;
