import type { AgendaEntry } from './types';

// Datos inventados, solo para las pruebas: no dependen de la agenda real ni del día en que se corren.
type Row = Pick<AgendaEntry, 'name' | 'venueId' | 'day' | 'time' | 'genres' | 'cover'> & Partial<AgendaEntry> & { slug: string };

const entry = ({ slug, ...row }: Row): AgendaEntry => ({
  id: `${slug}-${row.day}`,
  source: 'niceto',
  externalId: slug,
  sourceUrl: 'https://nicetoclub.com/agenda/',
  ticketUrl: `https://venti.live/evento/${slug}`,
  fetchedAt: '2026-12-26T02:31:10-03:00',
  artists: [row.name],
  ...row,
});

export const agenda: AgendaEntry[] = [
  entry({ slug: 'wild-nothing', name: 'Wild Nothing', venueId: 'niceto', day: '2026-12-31', time: '20:00', genres: ['shoegaze', 'indie'], cover: 'pedalera' }),
  entry({ slug: 'lote-baldio', name: 'Lote Baldío', venueId: 'trastienda', day: '2026-12-31', time: '20:30', genres: ['experimental', 'electronica'], cover: 'modular' }),
  entry({ slug: 'barbi-recanati', name: 'Barbi Recanati', venueId: 'c-art-media', day: '2027-01-02', time: '21:00', genres: ['rock', 'indie'], cover: 'guitarra' }),
  entry({ slug: 'perras-on-the-beach', name: 'Perras on the Beach', venueId: 'niceto', day: '2027-01-07', time: '20:00', genres: ['indie', 'rock'], cover: 'banda' }),
  entry({ slug: 'cable-pelado', name: 'Cable Pelado', venueId: 'uniclub', day: '2027-01-07', time: '21:00', genres: ['punk', 'post-punk'], cover: 'grito' }),
  entry({ slug: 'fin-del-mundo', name: 'Fin del Mundo', venueId: 'niceto', day: '2027-01-08', time: '20:00', genres: ['shoegaze', 'indie'], cover: 'guitarraazul', minAge: 18, fromTicketPage: true }),
  entry({ slug: 'turno-noche', name: 'Turno Noche', venueId: 'vorterix', day: '2027-01-08', time: '23:59', genres: ['electronica', 'hip-hop'], cover: 'cajaderitmos', artists: [] }),
  entry({ slug: 'bb-asul-dum-chica', name: 'BB Asul + Dum Chica', venueId: 'konex', day: '2027-01-09', time: '21:00', genres: ['punk', 'pop'], cover: 'publico', artists: ['BB Asul', 'Dum Chica'], status: 'sold_out' }),
  entry({
    slug: 'feli-colina', name: 'Feli Colina', venueId: 'tangente', day: '2027-01-10', time: '20:00', genres: ['folk', 'pop'], cover: 'criolla',
    source: 'livepass', sourceUrl: 'https://livepass.com.ar/events/feli-colina', ticketUrl: 'https://livepass.com.ar/events/feli-colina', price: 25760,
  }),
  entry({ slug: 'cinta-magnetica', name: 'Cinta Magnética', venueId: 'niceto-bar', day: '2027-03-12', time: '20:00', genres: ['experimental'], cover: 'casete' }),
  entry({ slug: 'costa-gris', name: 'Costa Gris', venueId: 'humboldt', day: '2027-05-20', time: '20:30', genres: ['post-punk'], cover: 'bajo' }),
];
