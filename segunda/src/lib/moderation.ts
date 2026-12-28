import { venues } from '@/data/venues';
import { fold, hasLetterOrNumber, tokens } from './text';

export type ModerationReason =
  | 'link' | 'phone' | 'contact' | 'address'
  | 'insult' | 'sexual' | 'threat' | 'repeated';

export type Verdict =
  | { verdict: 'ok' }
  | { verdict: 'warn' | 'hold' | 'block'; reason: ModerationReason; message: string };

export type ModerationContext = { recentOwn?: string[]; venueAddress?: string };

const messages: Record<ModerationReason, string> = {
  link: 'El chat no permite enlaces. Sacalo para poder enviar.',
  phone: 'Parece un teléfono. Mejor coordinen por acá.',
  contact: 'Parece un contacto de otra red. Mejor coordinen por acá.',
  address: 'Parece una dirección particular. Conviene encontrarse en la puerta de la sala.',
  insult: 'Este mensaje puede caer mal. ¿Lo querés cambiar?',
  sexual: 'Este mensaje puede incomodar. ¿Lo querés cambiar?',
  threat: 'Este mensaje quedó retenido y no se envió.',
  repeated: 'Ya mandaste este mensaje varias veces.',
};

const LINK = new RegExp([
  String.raw`\b[a-z][a-z\d+.-]*:\/\/`,
  String.raw`\bwww\.`,
  String.raw`\b[\w-]+\.[a-z]{2,}\/\S`,
  String.raw`\b[\w-]+\.(?:com|net|org|info|link|xyz|ar|gg|ee|ly|gl|io|co|tv|app|dev|online|site|be|live|store|shop|page|events|fm)(?:\.[a-z]{2})?(?=$|[\s/,.;:!?)])`,
  // "Dale.Me copa" no es un enlace: con .me solo cuentan los servicios conocidos o el final de la frase.
  String.raw`\b(?:wa|t|m|ig|telegram|about|paypal)\.me\b`,
  String.raw`\b[\w-]+\.me(?=$|\s*[,;:!?)])`,
].join('|'));
const EMAIL = /\b[\w.+-]+@[\w-]+\.\w+/;
// Palabras que siguen a "instagram" al hablar de la red y no de una cuenta: "vi en instagram que cambió".
const NETWORK_TALK = 'que|del|los|las|una|uno|dice|decia|dijo|dijeron|para|por|con|pero|como|cuando|donde|esta|estan|estaba|hay|hoy|ayer|sale|salio|subieron|subio|pusieron|puso|publicaron|avisaron|aviso|oficial|asi|sin|muy|tambien|porque|nada|todo|todos|historias?|igual|ahora|nunca|siempre';
const HANDLE = new RegExp(
  String.raw`(?:^|\s)@\w{3,}|\b(?:ig|insta|instagram|telegram|tiktok|arroba)(?:\s*(?::|\bes\b)\s*|\s+(?!(?:${NETWORK_TALK})\b))\w[\w.]{2,}`,
);
const DATE = /\b(?:(?:0?[1-9]|[12]\d|3[01])([-/.])(?:0?[1-9]|1[0-2])\1(?:20)?2\d|202\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\b/g;
const PHONE = /(?:\+?\d[\s().-]{0,2}){8,}/;
const HOME = /\b(?:vivo|paro|estoy viviendo) (?:en|sobre) (?:la calle |av\.? |avenida )?[a-z. ]+\d{2,5}|\b(?:mi|a) (?:casa|depto|departamento) (?:es|queda|en)\b.*\d|\bpiso \d+|\b(?:depto|dpto|departamento) \d+\s*[a-z]?\b/;
const STREET_KEYWORD = /\b(?:av|avenida|calle|pasaje|pje)\b\.? ([a-z. ]+?)(\d{2,5})\b/;
const STREET_NAME = /(\p{Lu}[\p{L}.]+(?: \p{Lu}[\p{L}.]+)*) (\d{3,5})\b(?!\s*(?:pesos|mangos|lucas|personas))/gu;
const NOT_STREET = /^(?:desde|hasta|tipo|son|somos|hay|fecha|ano|en|el|la|los|las|a|quedan?|tengo|tenes|entradas?|tickets?|precio|total|gast\w+|pagu?\w+|cuestan?|costo|costaron|costaba|sal(?:e|en|io|ieron|ia)|vale[ns]?|valia|cobr\w+|compr\w+|traje|traigo|trae|llev\w+|junt\w+|puse|pongo|debo|debes|transfer\w+|pase|bondi|colectivo|linea|interno|tren|subte)\b/;

const GENERIC_STREET = ['av', 'avenida', 'calle', 'cnel', 'dr', 'gral', 'san', 'santa'];

const HARM = [
  'matar', 'violar', 'reventar', 'prender fuego', 'cagar a (?:palos|trompadas|pinas|tiros|golpes)', 'hacer mierda',
  '(?:romper|partir) (?:la cara|la cabeza|la boca|los dientes|el orto|el culo|toda|todo)', 'acuchillar', 'apunalar',
].join('|');
// "Te pego un grito cuando llego" no es un golpe.
const HIT_OK = String.raw`(?! (?:un |una )?(?:llamad\w+|tubazo|grito|chiflido|silbido|toque|mensaje|vuelta|abrazo))`;
const THREAT = new RegExp([
  String.raw`\b(?:te|los|las|la|lo) (?:voy|vamos) a (?:${HARM})\b`,
  String.raw`\bte (?:voy|vamos) a pegar\b${HIT_OK}`,
  String.raw`\b(?:voy|vamos) a (?:matar|violar|cagar a (?:palos|trompadas|pinas|tiros)|reventar|acuchillar|apunalar)(?:te|los|las)\b`,
  // "Te mato si te perdés este show" es una forma de decir.
  String.raw`\bte mato\b(?! si (?:te )?(?:l[aeo]s? )?perdes\b)`,
  String.raw`\bte (?:violo|reviento|acuchillo|apunalo|prendo fuego|hago mierda)\b`,
  String.raw`\bte pego\b${HIT_OK}`,
  String.raw`\bte (?:rompo|parto) (?:la cara|la cabeza|la boca|los dientes|el orto|el culo|toda|todo)\b`,
  String.raw`\bte cago a (?:palos|trompadas|pinas|tiros|golpes)\b`,
  String.raw`\bse donde vivis\b`,
  String.raw`\bte voy a encontrar y\b`,
  // "Te voy a buscar una birra, si no te vas a arrepentir" es una invitación.
  String.raw`\bte (?:voy|vamos) a (?:buscar|esperar)\b(?:(?!\bsi no (?:venis )?te vas\b).){0,40}\bte vas a arrepentir\b(?! (?:si|de)\b)`,
  String.raw`\bte (?:voy|vamos) a seguir hasta (?:tu casa|tu trabajo|donde vivis)\b`,
  String.raw`\bsos boleta\b(?! si (?:llegas tarde|(?:te )?(?:l[aeo]s? )?perdes)\b)`,
].join('|'));
const SEXUAL =
  /\b(?:nudes?|garchar(?:te)?|garchamos|te garcho|chupamela|chupame la|coger con vos|cogerte|te cogeria|te (?:voy|vamos) a coger|te (?:quiero|quisiera) (?:coger|garchar)|te cojo|queres coger|foto en bolas|mostrame (?:las tetas|el culo(?! del )|la concha|la pija)|(?:mandame|pasame|quiero) (?:una |unas |tus )?(?:fotos?|videos?)(?: tuy[ao]s?)? (?:sin ropa|en bolas|en tetas|en pelotas|desnud[ao]s?))\b/;
const MOTHER = 'la concha de tu (?:madre|hermana)|la (?:re )?(?:puta|concha) que te pario';
const SLUR = String.raw`hij[oa]s? de (?:(?:re|mil|remil) )*put[ao]s?|hdp|mierda|basura|put[ao]|gord[ao]|negr[ao]|trol[ao]|enferm[ao]|forr[ao]|sorete|asco|pelotud[ao]|imbecil|idiota|tarad[ao]|conchud[ao]|zorra|villero|villera`;
const INSULT = new RegExp([
  String.raw`\b(?:sos|eres|son) (?:(?:un|una|unos|unas|re|muy|alto|alta|flor de|tremendo|tremenda|terrible) )*(?:${SLUR})\b`,
  String.raw`\b(?:callate|andate|rajate|tomatela|cerra (?:la boca|el orto|el culo))[ ,]+(?:(?:un|una|la|el) )?(?:${SLUR})\b`,
  String.raw`\bandate a (?:la mierda|cagar|${MOTHER})\b`,
  String.raw`\b(?:${MOTHER})\b`,
  String.raw`\bcerra el (?:orto|culo)\b`,
  // Suelto y sin más, va dirigido; "qué hijo de puta, cómo toca" es otra cosa.
  String.raw`^(?:che )?hij[oa] de (?:(?:re|mil|remil) )*put[ao][ .!]*$`,
  String.raw`\bnegr[ao]s? (?:de mierda|viller[ao]s?)\b`,
  String.raw`\b(?:put[ao]|trol[ao]|gord[ao]|bolivian[ao]|paragua(?:yo|ya)|judi[ao]|viller[ao]) de mierda\b`,
  String.raw`\b(?:bolivian|paraguay|peruan|venezolan|chin|judi)[ao]s? (?:suci|asqueros|mugrient|ronos)[ao]s?\b`,
  String.raw`\b(?:volve(?:te)?|andate) a tu pais\b`,
  String.raw`\b(?:maricon(?:es)?|mogolic[ao]s?|conchud[ao]s?)\b`,
  String.raw`\b(?:matate|morite|suicidate|ojala (?:que )?te (?:mueras|maten|violen|mates|pise un (?:auto|bondi|tren)))\b`,
].join('|'));

function flag(verdict: 'warn' | 'hold' | 'block', reason: ModerationReason): Verdict {
  return { verdict, reason, message: messages[reason] };
}

function looksLikeAddress(raw: string, folded: string, venueAddress?: string): boolean {
  if (HOME.test(folded)) return true;
  const isVenue = (street: string, number: string) =>
    [venueAddress ?? '', ...venues.map((v) => v.address)].some(
      (address) => address.endsWith(` ${number}`) && tokens(street).some((t) => !GENERIC_STREET.includes(t) && tokens(address).includes(t)),
    );
  const keyword = folded.match(STREET_KEYWORD);
  if (keyword) return !isVenue(keyword[1]!, keyword[2]!);
  return [...raw.matchAll(STREET_NAME)].some((match) => {
    const [found, street, number] = match as unknown as [string, string, string];
    const n = Number(number);
    if (NOT_STREET.test(fold(street)) || (n >= 1950 && n <= 2100) || isVenue(street, number)) return false;
    // Al empezar la frase la mayúscula no dice nada: ahí solo cuenta si es toda la frase, como "Gorriti 4500".
    const opens = /(?:^|[.!?¡¿\n])\s*$/.test(raw.slice(0, match.index)) && !street.includes(' ');
    const closes = /^\s*(?:$|[.,!?\n])/.test(raw.slice(match.index + found.length));
    return !opens || closes;
  });
}

/** Heurística local que simula la moderación del servidor. No reemplaza una revisión real. */
export function moderate(text: string, context: ModerationContext = {}): Verdict {
  const folded = fold(text);
  if (THREAT.test(folded)) return flag('hold', 'threat');
  if (EMAIL.test(folded)) return flag('warn', 'contact');
  if (LINK.test(folded)) return flag('block', 'link');
  if (PHONE.test(folded.replace(DATE, 'x'))) return flag('warn', 'phone');
  if (HANDLE.test(folded)) return flag('warn', 'contact');
  if (looksLikeAddress(text, folded, context.venueAddress)) return flag('warn', 'address');
  if (SEXUAL.test(folded)) return flag('warn', 'sexual');
  if (INSULT.test(folded)) return flag('warn', 'insult');
  if ((context.recentOwn ?? []).slice(-3).filter((t) => fold(t) === folded).length >= 2) {
    return flag('warn', 'repeated');
  }
  return { verdict: 'ok' };
}

// "Ciclo 2026-2027" y "Temporada 2026 2027" no son teléfonos.
const YEARS = /(\d[\s().-]{0,2})?20\d\d(?: ?[-/] ?| )20\d\d(?![\s().-]{0,2}\d)/g;

const PUBLIC_ERRORS: Partial<Record<ModerationReason, string>> = {
  link: 'Parece un enlace. Escribilo de otra forma.',
  phone: 'Parece un teléfono. Escribilo de otra forma.',
  contact: 'Parece un contacto de una red social. Escribilo de otra forma.',
};

/** Para nombres de fechas, bandas y lugares: admite direcciones, no contactos, enlaces ni insultos. */
export function publicTextError(text: string): string | null {
  const check = moderate(text.replace(YEARS, (all, digit?: string) => (digit ? all : 'x')));
  if (check.verdict === 'ok' || check.reason === 'address') return null;
  return PUBLIC_ERRORS[check.reason] ?? 'Tiene palabras que no se pueden usar.';
}

// Sueltos ya alcanzan en un alias. "Gorda", "negra" o "villera" no: hay quien los usa para sí.
const ALIAS_INSULT = String.raw`pelotud[ao]s?|forr[ao]s?|conchud[ao]s?|mogolic[ao]s?|tarad[ao]s?|imbecil|idiota|sorete|zorra|hdp|hij[oa] ?de ?put[ao]|put[ao]s?|trol[ao]s?|mierda|nazi|hitler|violador(?:es)?`;
const ALIAS_WORD = new RegExp(String.raw`\b(?:${ALIAS_INSULT})\b`);
const ALIAS_WHOLE = new RegExp(String.raw`^(?:(?:el|la|un|una|soy|sos|re))?(?:${ALIAS_INSULT})$`);

function isOffensiveAlias(folded: string): boolean {
  const words = folded.replace(/[^a-z]+/g, ' ').trim();
  const joined = words.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (letters) => letters.replace(/ /g, ''));
  return [SEXUAL, INSULT, THREAT, ALIAS_WORD].some((rule) => rule.test(joined)) || ALIAS_WHOLE.test(words.replace(/ /g, ''));
}

export function aliasError(alias: string): string | null {
  const value = alias.trim();
  if (value.length < 3) return 'Usá al menos 3 caracteres.';
  if (value.length > 20) return 'Usá hasta 20 caracteres.';
  if (!/^[\p{L}\p{N} _.-]+$/u.test(value)) return 'Usá solo letras, números, espacios, puntos o guiones.';
  if (!hasLetterOrNumber(value)) return 'Usá al menos una letra o un número.';
  const folded = fold(value);
  if (/\d{6,}/.test(folded.replace(/[ _.-]/g, ''))) return 'No pongas un teléfono en el alias.';
  if (LINK.test(folded)) return 'No pongas un enlace en el alias.';
  if (HANDLE.test(folded)) return 'No pongas redes en el alias.';
  if (/^(?:segunda|admin|administracion|moderacion|soporte|equipo segunda)$/.test(folded)) return 'Ese alias está reservado.';
  if (isOffensiveAlias(folded)) return 'Elegí otro alias.';
  return null;
}
