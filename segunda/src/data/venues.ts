import { closeWord, fold, plain } from '@/lib/text';
import type { Venue } from './types';

// Direcciones públicas; coordenadas de OpenStreetMap y del geocodificador de la Ciudad (USIG).
export const venues: Venue[] = [
  { id: 'niceto', name: 'Niceto Club', address: 'Av. Cnel. Niceto Vega 5510', area: 'Palermo', lat: -34.58741, lng: -58.43891 },
  // Mismo edificio que Niceto Club, con entrada propia. La agenda también dice 1853, pero su pie de página y las entradas dan 1358.
  { id: 'humboldt', name: 'Humboldt', address: 'Humboldt 1358', area: 'Palermo', lat: -34.58764, lng: -58.43895 },
  { id: 'niceto-bar', name: 'Niceto Bar', address: 'Av. Cnel. Niceto Vega 5507', area: 'Palermo', lat: -34.58726, lng: -58.43835 },
  { id: 'tangente', name: 'La Tangente', address: 'Honduras 5317', area: 'Palermo', lat: -34.58659, lng: -58.43308 },
  { id: 'c-art-media', name: 'C Art Media', address: 'Av. Corrientes 6271', area: 'Chacarita', lat: -34.59061, lng: -58.44794 },
  { id: 'konex', name: 'Ciudad Cultural Konex', address: 'Sarmiento 3131', area: 'Balvanera', lat: -34.60605, lng: -58.41027 },
  { id: 'vorterix', name: 'Teatro Vorterix', address: 'Av. Federico Lacroze 3455', area: 'Colegiales', lat: -34.58006, lng: -58.45101 },
  { id: 'trastienda', name: 'La Trastienda', address: 'Balcarce 460', area: 'Monserrat', lat: -34.6131, lng: -58.37053 },
  { id: 'uniclub', name: 'Uniclub', address: 'Guardia Vieja 3360', area: 'Balvanera', lat: -34.60286, lng: -58.41213 },
  { id: 'cafe-berlin', name: 'Café Berlín', address: 'Av. San Martín 6656', area: 'Villa Devoto', lat: -34.59285, lng: -58.50809 },
  { id: 'brandon', name: 'Casa Brandon', address: 'Luis María Drago 236', area: 'Villa Crespo', lat: -34.60199, lng: -58.43689 },
  // Sin agenda propia en la app: se comprobó la dirección y que tuvieran actividad en 2026.
  { id: 'moran', name: 'Cultural Morán', address: 'Pedro Morán 2147', area: 'Agronomía', lat: -34.58733, lng: -58.48758 },
  { id: 'bula', name: 'Club Cultural Bula', address: 'Bulnes 998', area: 'Almagro', lat: -34.60006, lng: -58.41778 },
  { id: 'emergente-almagro', name: 'El Emergente Almagro', address: 'Francisco Acuña de Figueroa 1030', area: 'Almagro', lat: -34.59898, lng: -58.42203 },
  { id: 'emergente', name: 'El Emergente', address: 'Gallo 333', area: 'Almagro', lat: -34.60471, lng: -58.41327 },
  { id: 'roseti', name: 'Roseti', address: 'Gallo 764', area: 'Almagro', lat: -34.60074, lng: -58.41246 },
  { id: 'caff', name: 'CAFF', address: 'Sánchez de Bustamante 772', area: 'Almagro', lat: -34.60149, lng: -58.41412 },
  { id: 'maquinal', name: 'Maquinal', address: 'Anchorena 364', area: 'Balvanera', lat: -34.60583, lng: -58.41112 },
  { id: 'portal', name: 'El Portal Teatro', address: 'Lavalle 3073', area: 'Balvanera', lat: -34.60263, lng: -58.40938 },
  { id: 'jj', name: 'JJ Circuito Cultural', address: 'Jean Jaurès 347', area: 'Balvanera', lat: -34.60599, lng: -58.40964 },
  { id: 'rojas', name: 'Centro Cultural Rojas', address: 'Av. Corrientes 2038', area: 'Balvanera', lat: -34.60459, lng: -58.39587 },
  { id: 'auditorio-belgrano', name: 'Auditorio Belgrano', address: 'Virrey Loreto 2348', area: 'Belgrano', lat: -34.56662, lng: -58.44936 },
  { id: 'centenario', name: 'Anfiteatro del Parque Centenario', address: 'Av. Ángel Gallardo y Leopoldo Marechal', area: 'Caballito', lat: -34.60583, lng: -58.43687 },
  { id: 'la-fabrica', name: 'La Fábrica', address: 'Fitz Roy 1245', area: 'Chacarita', lat: -34.58804, lng: -58.44072 },
  { id: 'artlab', name: 'Artlab', address: 'Roseti 93', area: 'Chacarita', lat: -34.58616, lng: -58.44639 },
  { id: 'guevara', name: 'Galpón de Guevara', address: 'Guevara 326', area: 'Chacarita', lat: -34.58731, lng: -58.44946 },
  { id: 'roxy-bar', name: 'The Roxy Bar & Grill', address: 'Av. Federico Lacroze 3499', area: 'Chacarita', lat: -34.58037, lng: -58.45099 },
  { id: 'flores', name: 'El Teatro Flores', address: 'Av. Rivadavia 7806', area: 'Floresta', lat: -34.63223, lng: -58.47476 },
  { id: 'usina', name: 'Usina del Arte', address: 'Agustín Caffarena 1', area: 'La Boca', lat: -34.62869, lng: -58.3561 },
  { id: 'sala-41', name: 'Sala 41', address: 'Bolívar 674', area: 'Monserrat', lat: -34.61573, lng: -58.37311 },
  { id: 'obras', name: 'Estadio Obras', address: 'Av. del Libertador 7395', area: 'Núñez', lat: -34.54578, lng: -58.45824 },
  { id: 'strummer', name: 'Strummer Bar', address: 'Godoy Cruz 1631', area: 'Palermo', lat: -34.58788, lng: -58.43447 },
  { id: 'lucille', name: 'Lucille', address: 'Gorriti 5520', area: 'Palermo', lat: -34.58548, lng: -58.43654 },
  { id: 'groove', name: 'Groove', address: 'Av. Santa Fe 4389', area: 'Palermo', lat: -34.57965, lng: -58.42324 },
  { id: 'roxy', name: 'The Roxy Live', address: 'Av. Cnel. Niceto Vega 5542', area: 'Palermo', lat: -34.5871, lng: -58.43894 },
  { id: 'bebop', name: 'Bebop Club', address: 'Uriarte 1658', area: 'Palermo', lat: -34.58705, lng: -58.43156 },
  { id: 'makena', name: 'Makena Cantina Club', address: 'Fitz Roy 1519', area: 'Palermo', lat: -34.58557, lng: -58.43785 },
  { id: 'la-llama', name: 'La Llama', address: 'Paraguay 5519', area: 'Palermo', lat: -34.57683, lng: -58.4342 },
  { id: 'richards', name: 'Centro Cultural Richards', address: 'Honduras 5272', area: 'Palermo', lat: -34.58708, lng: -58.43269 },
  { id: 'club-911', name: 'Club Social 911', address: 'Julián Álvarez 1272', area: 'Palermo', lat: -34.5945, lng: -58.42672 },
  { id: 'liverpool', name: 'Liverpool Club', address: 'José Antonio Cabrera 4255', area: 'Palermo', lat: -34.59507, lng: -58.42508 },
  { id: 'planta-inclan', name: 'Planta Inclán', address: 'Inclán 2661', area: 'Parque Patricios', lat: -34.63005, lng: -58.40172 },
  { id: 'recoleta', name: 'Centro Cultural Recoleta', address: 'Junín 1930', area: 'Recoleta', lat: -34.5865, lng: -58.39158 },
  { id: 'coliseo', name: 'Teatro Coliseo', address: 'Marcelo T. de Alvear 1125', area: 'Retiro', lat: -34.5968, lng: -58.38326 },
  { id: 'galpon-b', name: 'Galpón B', address: 'Cochabamba 2536', area: 'San Cristóbal', lat: -34.62504, lng: -58.40084 },
  { id: 'nave01', name: 'Nave01', address: 'Sarmiento 1662', area: 'San Nicolás', lat: -34.60553, lng: -58.39015 },
  { id: 'gran-rex', name: 'Teatro Gran Rex', address: 'Av. Corrientes 857', area: 'San Nicolás', lat: -34.60345, lng: -58.37888 },
  { id: 'opera', name: 'Teatro Ópera', address: 'Av. Corrientes 860', area: 'San Nicolás', lat: -34.60363, lng: -58.37895 },
  { id: 'ccc', name: 'Centro Cultural de la Cooperación', address: 'Av. Corrientes 1543', area: 'San Nicolás', lat: -34.60415, lng: -58.38854 },
  { id: 'borges', name: 'Centro Cultural Borges', address: 'Viamonte 525', area: 'San Nicolás', lat: -34.5998, lng: -58.3747 },
  { id: 'palacio-libertad', name: 'Palacio Libertad', address: 'Sarmiento 151', area: 'San Nicolás', lat: -34.60424, lng: -58.36938 },
  { id: 'espacio-riva', name: 'Espacio Riva', address: 'Pasaje Rivarola 175', area: 'San Nicolás', lat: -34.60657, lng: -58.38541 },
  { id: 'xirgu', name: 'Teatro Margarita Xirgu', address: 'Chacabuco 875', area: 'San Telmo', lat: -34.61817, lng: -58.37592 },
  { id: 'tasso', name: 'Torquato Tasso', address: 'Defensa 1575', area: 'San Telmo', lat: -34.62616, lng: -58.37106 },
  { id: 'pasaje-luna', name: 'El Pasaje de la Luna', address: 'San Lorenzo 365', area: 'San Telmo', lat: -34.6166, lng: -58.37113 },
  { id: 'matienzo', name: 'Club Cultural Matienzo', address: 'Av. Juan B. Justo 2959', area: 'Villa Crespo', lat: -34.59747, lng: -58.44843 },
  { id: 'moscu', name: 'Moscú', address: 'Av. Raúl Scalabrini Ortiz 343', area: 'Villa Crespo', lat: -34.59951, lng: -58.43802 },
  { id: 'marquee', name: 'Marquee', address: 'Av. Raúl Scalabrini Ortiz 666', area: 'Villa Crespo', lat: -34.5973, lng: -58.43492 },
  { id: 'biri-biri', name: 'Biri Biri', address: 'Malabia 1175', area: 'Villa Crespo', lat: -34.59381, lng: -58.43154 },
  { id: 'club-v', name: 'Club V', address: 'Av. Corrientes 5008', area: 'Villa Crespo', lat: -34.6007, lng: -58.43656 },
  { id: 'vuela-el-pez', name: 'Vuela el Pez', address: 'Thames 240', area: 'Villa Crespo', lat: -34.59763, lng: -58.44626 },
  { id: 'movistar-arena', name: 'Movistar Arena', address: 'Humboldt 450', area: 'Villa Crespo', lat: -34.59474, lng: -58.44779 },
  { id: 'deseo', name: 'Deseo', address: 'Av. Chorroarín 1040', area: 'Villa Ortúzar', lat: -34.58451, lng: -58.46973 },
  { id: 'lalala', name: 'Lalalá', address: 'Av. Álvarez Thomas 1541', area: 'Villa Ortúzar', lat: -34.57846, lng: -58.46384 },
  { id: 'otra-historia', name: 'Otra Historia', address: 'Estomba 851', area: 'Villa Ortúzar', lat: -34.58341, lng: -58.46479 },
  { id: '25-de-mayo', name: 'Centro Cultural 25 de Mayo', address: 'Av. Triunvirato 4444', area: 'Villa Urquiza', lat: -34.57618, lng: -58.48357 },
  { id: 'gran-rivadavia', name: 'Teatro Gran Rivadavia', address: 'Av. Rivadavia 8636', area: 'Vélez Sarsfield', lat: -34.63482, lng: -58.48537 },
];

const listed = [...venues].sort((a, b) => (fold(a.name) < fold(b.name) ? -1 : 1));

/** Otros nombres con los que se conoce a una sala */
const aliases: Record<string, string[]> = {
  'auditorio-belgrano': ['Auditorio de Belgrano'],
  'c-art-media': ['Complejo C Art Media', 'Complejo Art Media'],
  caff: ['Club Atlético Fernández Fierro'],
  ccc: ['CCC'],
  konex: ['Centro Cultural Konex'],
  marquee: ['El Marquee', 'Marquee Session Live'],
  matienzo: ['Centro Cultural Matienzo'],
  obras: ['Obras Sanitarias'],
  'palacio-libertad': ['CCK', 'Centro Cultural Kirchner'],
  rojas: ['Centro Cultural Ricardo Rojas'],
  tasso: ['Centro Cultural Torquato Tasso'],
};

const index = listed.map((venue) => {
  const names = [venue.name, ...(aliases[venue.id] ?? [])];
  return {
    venue,
    name: plain(venue.name),
    joined: names.map((name) => plain(name).replaceAll(' ', '')),
    nameWords: names.flatMap((name) => plain(name).split(' ')),
    placeWords: plain(`${venue.address} ${venue.area}`).split(' '),
    text: [...names, venue.address, venue.area].map((part) => `${plain(part)} ${fold(part)}`).join(' '),
  };
});

/** Salas en orden alfabético que coinciden con lo escrito, por nombre, dirección o barrio, sin contar tildes, mayúsculas ni signos. */
export function searchVenues(query: string): Venue[] {
  const text = plain(query);
  if (!text) return listed;
  const words = text.split(' ');
  const rank = ({ name }: (typeof index)[number]) =>
    name.startsWith(text) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2;
  return index
    .filter((entry) => words.every((w) => entry.text.includes(w)))
    .sort((a, b) => rank(a) - rank(b))
    .map(({ venue }) => venue);
}

const GENERIC = [
  'bar', 'centro', 'club', 'cultural', 'espacio', 'live', 'sala', 'social', 'teatro', 'the',
  'de', 'del', 'el', 'en', 'la', 'las', 'los', 'y',
];
const distinctive = (text: string) => plain(text).split(' ').filter((w) => w && !GENERIC.includes(w));

/** Para cuando searchVenues no encuentra nada: las más parecidas, con errores de tipeo o alguna palabra de más. */
export function similarVenues(query: string): Venue[] {
  const joined = plain(query).replaceAll(' ', '');
  const words = distinctive(query);
  const within = (word: string, list: string[]) =>
    list.some((w) => closeWord(word, w) || (word.length > 2 && closeWord(word, w.slice(0, word.length))));
  const rank = ({ joined: names, nameWords, placeWords }: (typeof index)[number]) => {
    if (names.some((name) => closeWord(joined, name))) return 0;
    if (words.length === 0) return 3;
    if (words.every((w) => within(w, nameWords))) return 0;
    if (words.every((w) => within(w, [...nameWords, ...placeWords]))) return 1;
    return words.some((w) => w.length > 3 && within(w, nameWords)) ? 2 : 3;
  };
  return index
    .map((entry) => ({ venue: entry.venue, rank: rank(entry) }))
    .filter((entry) => entry.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5)
    .map(({ venue }) => venue);
}

/** Hasta dos salas de la lista que podrían ser un punto marcado a mano: por el nombre o porque están al lado. */
export function venuesForPin(pin: { lat: number; lng: number }, name: string): Venue[] {
  const words = distinctive(name);
  const nearest = (options: Venue[]) =>
    options.sort((a, b) => distanceMeters(a, pin) - distanceMeters(b, pin)).slice(0, 2);
  const named = words.length === 0 ? [] : index
    .filter(({ nameWords }) => words.every((w) => nameWords.some((other) => closeWord(w, other))))
    .map(({ venue }) => venue);
  return nearest(named.length > 0 ? named : venues.filter((v) => distanceMeters(v, pin) < SAME_PLACE));
}

/** El rectángulo del mapa. Para saber si un punto es de la Ciudad, `isInCaba`. */
export const CABA = { north: -34.526, south: -34.706, west: -58.532, east: -58.335 };

// Perímetro oficial de la Ciudad (data.buenosaires.gob.ar), simplificado. Por tierra se aparta menos de 40 m;
// del lado del río va por fuera de la costa, para incluir muelles, dársenas y la escollera.
export const CITY_LIMIT: [lat: number, lng: number][] = [
  [-34.6297, -58.3425], [-34.6317, -58.3461], [-34.6325, -58.3486], [-34.6323, -58.3501], [-34.6336, -58.3528], [-34.6351, -58.3533],
  [-34.6365, -58.3541], [-34.6392, -58.358], [-34.6392, -58.3604], [-34.6399, -58.3614], [-34.6407, -58.3609], [-34.6419, -58.3581],
  [-34.644, -58.3573], [-34.645, -58.3576], [-34.646, -58.3598], [-34.6481, -58.3624], [-34.6482, -58.3643], [-34.6513, -58.3697],
  [-34.6536, -58.3698], [-34.655, -58.3725], [-34.6568, -58.3741], [-34.6578, -58.3852], [-34.6603, -58.388], [-34.6623, -58.3932],
  [-34.662, -58.3973], [-34.6612, -58.3979], [-34.6609, -58.3998], [-34.6594, -58.4025], [-34.66, -58.4072], [-34.6584, -58.4124],
  [-34.6602, -58.42], [-34.6621, -58.4242], [-34.6649, -58.4274], [-34.7053, -58.4617], [-34.6543, -58.5292], [-34.6155, -58.5315],
  [-34.5495, -58.5006], [-34.5333, -58.4638], [-34.5269, -58.4596], [-34.5261, -58.4573], [-34.5297, -58.4512], [-34.5349, -58.4486],
  [-34.5357, -58.4437], [-34.5386, -58.4401], [-34.5414, -58.434], [-34.5478, -58.4266], [-34.5538, -58.4157], [-34.5561, -58.409],
  [-34.5615, -58.4035], [-34.5602, -58.3985], [-34.5638, -58.3978], [-34.566, -58.3955], [-34.5688, -58.39], [-34.5681, -58.3829],
  [-34.5677, -58.3803], [-34.5732, -58.3697], [-34.576, -58.3575], [-34.5865, -58.3543], [-34.6022, -58.3462], [-34.6104, -58.34],
  [-34.6186, -58.338], [-34.6271, -58.3348], [-34.6285, -58.3361],
];

export function isInCaba(lat: number, lng: number): boolean {
  let inside = false;
  CITY_LIMIT.forEach(([aLat, aLng], i) => {
    const [bLat, bLng] = CITY_LIMIT.at(i - 1)!;
    if (aLat > lat !== bLat > lat && lng < ((bLng - aLng) * (lat - aLat)) / (bLat - aLat) + aLng) inside = !inside;
  });
  return inside;
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6_371_000;
}

const SAME_PLACE = 60;
export const isListed = (venue: Venue): boolean => venues.some((v) => v.id === venue.id);

const NICETO = ['niceto', 'humboldt', 'niceto-bar'];

/** Salas de un mismo complejo, fáciles de confundir: la agenda de Niceto llama a una "Humboldt (Niceto Club)". */
export const sameComplex = (a: Venue, b: Venue): boolean => {
  const near = (venue: Venue) => venues.some((v) => NICETO.includes(v.id) && sameVenue(v, venue));
  return near(a) && near(b);
};

/** Dos salas del catálogo pueden ser vecinas y aun así distintas; un punto marcado a mano se compara por cercanía. */
export function sameVenue(a: Venue, b: Venue): boolean {
  if (a.id === b.id || fold(a.name) === fold(b.name)) return true;
  return !(isListed(a) && isListed(b)) && distanceMeters(a, b) < SAME_PLACE;
}
