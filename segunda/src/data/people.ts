import type { Person } from './types';

export const people: Person[] = [
  { id: 'p-nube', alias: 'nube baja', avatarId: 'polilla', ageRange: '25-34', bands: ['Fin del Mundo', 'Slowdive'], genres: ['shoegaze', 'indie'], arrival: 'antes' },
  { id: 'p-tornillo', alias: 'tornillo', avatarId: 'ampli', ageRange: '25-34', bands: ['Fugazi', 'Dum Chica'], genres: ['punk', 'rock'], arrival: 'puntual' },
  { id: 'p-mandarina', alias: 'mandarina 9', avatarId: 'hongo', ageRange: '18-24', bands: ['Feli Colina', 'Perras on the Beach'], genres: ['folk', 'pop', 'indie'], arrival: 'antes' },
  { id: 'p-lado-b', alias: 'lado b', avatarId: 'casete', ageRange: '35-44', bands: ['Wild Nothing', 'The Cure'], genres: ['shoegaze', 'post-punk'], arrival: 'indistinto' },
  { id: 'p-baldosa', alias: 'baldosa floja', avatarId: 'gato', ageRange: '25-34', bands: ['Barbi Recanati', 'Sonic Youth'], genres: ['rock', 'indie'], arrival: 'antes' },
  { id: 'p-siesta', alias: 'siesta', avatarId: 'cactus', ageRange: '18-24', bands: ['BB Asul', 'Beach House'], genres: ['pop', 'indie', 'electronica'], arrival: 'indistinto' },
  { id: 'p-colectivo', alias: 'el 151', avatarId: 'radio', ageRange: '35-44', bands: ['Joy Division', 'Fin del Mundo'], genres: ['post-punk', 'rock'], arrival: 'puntual' },
  { id: 'p-tinta', alias: 'tinta', avatarId: 'pulpo', ageRange: '25-34', bands: ['Portishead', 'Björk'], genres: ['experimental', 'electronica', 'hip-hop'], arrival: 'antes' },
  { id: 'p-garua', alias: 'garúa', avatarId: 'fantasma', ageRange: '45+', bands: ['The Smiths', 'Barbi Recanati'], genres: ['rock', 'folk', 'indie'], arrival: 'puntual' },
  { id: 'p-surco', alias: 'surco', avatarId: 'vinilo', ageRange: '35-44', bands: ['Can', 'Stereolab'], genres: ['experimental', 'indie'], arrival: 'antes' },
  { id: 'p-pelusa', alias: 'pelusa', avatarId: 'gato', avatarColor: '#7d9bb0', ageRange: '18-24', bands: ['Dum Chica', 'IDLES'], genres: ['punk', 'post-punk', 'hip-hop'], arrival: 'antes' },
  { id: 'p-tranvia', alias: 'tranvía', avatarId: 'vinilo', avatarColor: '#5b8a80', ageRange: '45+', bands: ['Slowdive', 'Pixies'], genres: ['shoegaze', 'rock'], arrival: 'indistinto' },
];

export function personById(id: string): Person | null {
  return people.find((p) => p.id === id) ?? null;
}
