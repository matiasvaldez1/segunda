import { aliasError, moderate, publicTextError } from '@/lib/moderation';

const verdict = (text: string, venueAddress?: string) => {
  const v = moderate(text, { venueAddress });
  return v.verdict === 'ok' ? 'ok' : `${v.verdict}:${v.reason}`;
};

test.each([
  'boludo, llego tarde',
  'che pelotudo jaja estoy en la puerta',
  'la puta madre, perdí el bondi',
  'qué hijo de puta, cómo toca ese baterista',
  'me mata este tema',
  'llego 20:30, la entrada sale 15.000',
  'Tipo 2130 estoy',
  'Traje 3000 pesos en efectivo',
  'Dale.Me copa, vemos después',
  'tocaron en 2019 y 2023',
  'sos un genio',
  'nos vemos en la puerta de Niceto',
  'vi en instagram que cambió el horario',
  'dale.me copa',
  'son 2 cuadras.nos vemos',
  'vivo lejos pero llego bien',
  'te mata este disco',
  'te pego un grito cuando llego',
  'te voy a pegar un llamado',
  'te vas a morir cuando los escuches',
  'la van a romper hoy',
  'callate, qué temazo',
  'sos una genia',
  'Gasté 15000 en la entrada',
  'Pagué 5000',
  'Cuestan 25760',
  'Bondi 168 me deja',
  'Colectivo 140',
  'Es la puerta de Humboldt 1358',
  'Estoy en Av. Niceto Vega 5507',
  'Te mato si te perdés este show jaja',
  'te mato si la perdés',
  'te voy a buscar a la salida',
  'te voy a esperar en la puerta',
  'te vas a arrepentir si no venís',
  'te voy a buscar y te vas a arrepentir de no haber venido antes',
  'te voy a buscar una birra, si no te vas a arrepentir',
  'te voy a buscar por la salida, si no venís te vas a arrepentir',
  'sos boleta si llegás tarde jaja',
  'sos boleta si te lo perdés',
  'mostrame el culo del vinilo',
  'te voy a seguir hasta la puerta',
  'te quiero, sos lo más',
  'pasame la foto del flyer',
  'mandame fotos del show',
  'mostrame las entradas',
  'tengo la remera negra sucia',
  '¿cuándo volvés a tu país?',
  'volvé a tu casa tranqui',
  'me cago de frío',
  'El 13-01-2027 20:00',
  'el 13/01/27 a las 20:00',
])('pasa: %s', (text) => expect(verdict(text)).toBe('ok'));

test.each([
  ['mirá https://algo.com/x', 'block:link'],
  ['entrá a entradas.com.ar', 'block:link'],
  ['wa.me/5491155555555', 'block:link'],
  ['mirá linktr.ee/nube', 'block:link'],
  ['entrá a foo.dev/abc', 'block:link'],
  ['sitio.online/x', 'block:link'],
  ['algo.loquesea/x', 'block:link'],
  ['passline.ar', 'block:link'],
  ['bit.ly', 'block:link'],
  ['discord.gg', 'block:link'],
  ['wa.me', 'block:link'],
  ['entrá a wa.me y listo', 'block:link'],
  ['hxxps://foo', 'block:link'],
  ['t.me/pepe', 'block:link'],
  ['http://a', 'block:link'],
  ['instagram pepe99', 'warn:contact'],
  ['insta pepe', 'warn:contact'],
  ['arroba pepe99', 'warn:contact'],
  ['mi ig es pepe99', 'warn:contact'],
  ['escribime al 11 5555-4444', 'warn:phone'],
  ['+54 9 11 5555 4444', 'warn:phone'],
  ['soy @alguien.mas en ig', 'warn:contact'],
  ['mandame a yo@correo.com', 'warn:contact'],
  ['vivo en gorriti 4500', 'warn:address'],
  ['pasá por Gurruchaga 1234', 'warn:address'],
  ['mi casa queda en humboldt 1400', 'warn:address'],
  ['sos una mierda', 'warn:insult'],
  ['mandame una foto en bolas', 'warn:sexual'],
  ['te voy a coger', 'warn:sexual'],
  ['venti.live', 'block:link'],
  ['entrá a venti.live, está ahí', 'block:link'],
  ['Gorriti 4500', 'warn:address'],
  ['Estoy por Gorriti 1358', 'warn:address'],
  ['Es en Av. Cabildo 5510', 'warn:address'],
  ['11-5555-4444', 'warn:phone'],
  ['sos un hijo de puta', 'warn:insult'],
  ['sos una hija de puta', 'warn:insult'],
  ['Hijo de puta', 'warn:insult'],
  ['andate a la concha de tu madre', 'warn:insult'],
  ['callate gorda', 'warn:insult'],
  ['negra villera', 'warn:insult'],
  ['maricón', 'warn:insult'],
  ['suicidate', 'warn:insult'],
  ['ojalá te mueras', 'warn:insult'],
  ['te mato si no venís', 'hold:threat'],
  ['te voy a pegar', 'hold:threat'],
  ['te voy a violar', 'hold:threat'],
  ['voy a matarte', 'hold:threat'],
  ['te violo', 'hold:threat'],
  ['te rompo la cara', 'hold:threat'],
  ['te voy a cagar a trompadas', 'hold:threat'],
  ['te voy a buscar a la salida y te vas a arrepentir', 'hold:threat'],
  ['te voy a seguir hasta tu casa', 'hold:threat'],
  ['te voy a buscar, si no me contestás te vas a arrepentir', 'hold:threat'],
  ['sos boleta', 'hold:threat'],
  ['sos boleta si llegás a hablar', 'hold:threat'],
  ['mostrame el culo', 'warn:sexual'],
  ['te mato', 'hold:threat'],
  ['te quiero coger', 'warn:sexual'],
  ['mandame fotos tuyas sin ropa', 'warn:sexual'],
  ['pasame una foto desnuda', 'warn:sexual'],
  ['mostrame las tetas', 'warn:sexual'],
  ['boliviana sucia volvé a tu país', 'warn:insult'],
  ['andate a tu país', 'warn:insult'],
])('detecta: %s', (text, expected) => expect(verdict(text)).toBe(expected));

test('la dirección de la sala no es una dirección particular', () => {
  expect(verdict('Es en Niceto Vega 5510', 'Av. Cnel. Niceto Vega 5510')).toBe('ok');
  expect(verdict('es en av. niceto vega 5510', 'Av. Cnel. Niceto Vega 5510')).toBe('ok');
});

test('advierte ante insistencia', () => {
  expect(moderate('contestame', { recentOwn: ['contestame', 'Contestame'] })).toMatchObject({ reason: 'repeated' });
  expect(moderate('dale', { recentOwn: ['dale'] }).verdict).toBe('ok');
});

test('alias', () => {
  expect(aliasError('ñandú 9')).toBeNull();
  expect(aliasError('ab')).toBeTruthy();
  expect(aliasError('1155554444')).toBeTruthy();
  expect(aliasError('Moderación')).toBeTruthy();
  expect(aliasError('hola!!')).toBeTruthy();
  expect(aliasError('passline.ar')).toBeTruthy();
  expect(aliasError('insta pepe')).toBeTruthy();
});

test.each([
  'pelotudo', 'forro', 'mogolico', 'conchudo', 'negro villero', 'hdp', 'sos basura', 'p u t o', 'p.u.t.o', 'pe-lo-tu-do',
  'el_forro', 'Pelotudo99', 'hijo de puta', 'la puta', 'te mato', 'mogólico', 'violador', 'el violador',
])('alias ofensivo: %s', (alias) => expect(aliasError(alias)).toBe('Elegí otro alias.'));

test.each([
  'gorda', 'la negra', 'cumbia villera', 'boludita', 'computadora', 'disputa', 'controladora', 'diputado', 'pelota', 'el 151',
  'a b c', 'mandarina 9', 'forrest', 'punto fijo',
])('alias permitido: %s', (alias) => expect(aliasError(alias)).toBeNull());

test.each(['...', '---', '_ . _'])('alias sin letras ni números: %s', (alias) => {
  expect(aliasError(alias)).toBe('Usá al menos una letra o un número.');
});

test.each([
  'Ciclo 2026-2027', 'Ciclo 2026/2027', '2026 - 2027', 'Temporada 2026 2027', 'Festival 2027', 'Noche en Gorriti 4500', 'Los Fabulosos', 'La Mona + Las Ligas',
])('nombre permitido: %s', (name) => expect(publicTextError(name)).toBeNull());

test.each([
  ['Llamame 11 5555 4444', /teléfono/], ['Show 11 2026-2027', /teléfono/], ['2026-2027 555', /teléfono/], ['2026 2027 555', /teléfono/],
  ['Sesiones.fm', /enlace/], ['www.algo.com', /enlace/],
  ['Instagram Fest', /red social/], ['@sala_sur', /red social/],
  ['sos una mierda', /palabras/],
])('un nombre rechazado dice por qué: %s', (name, reason) => expect(publicTextError(name)).toMatch(reason));
