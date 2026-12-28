import type { Venue } from '@/data/types';
import { distanceMeters, isInCaba, venues } from '@/data/venues';
import { publicTextError } from '@/lib/moderation';
import { fold, hasLetterOrNumber } from '@/lib/text';

export type Pin = { lat: number; lng: number };
export type Selection =
  | { kind: 'none' }
  | { kind: 'venue'; venue: Venue }
  | { kind: 'pin'; pin: Pin; name: string; address: string };
export type PlaceErrors = { pin?: string; name?: string; address?: string };

const NO_ADDRESS = 'Punto marcado en el mapa';
const HOUSE = 'casa|casita|depto|dpto|departamento|patio|living|terraza|quincho|jardin|garage|balcon|ph';
const UNIT = String.raw`\b(?:piso|depto|dpto|dto|timbre|unidad funcional|planta baja|pb)\b|\buf ?\d`;
// "3b", "3 b" o "3ro b". Con "y" o "e" suele ser otra cosa: "3 y 4".
const DOOR = String.raw`\b\d{1,2} ?(?:ro|do|er|to|mo|vo|no|°|º)? ?[a-df-xz]\b`;
const HOME_NAME = new RegExp([
  UNIT,
  String.raw`\b(?:mi|mis|tu) (?:${HOUSE})s?\b`,
  String.raw`\b(?:${HOUSE}|lo) de (?:mi|mis|tu)\b`,
  String.raw`^en casa\b`,
  String.raw`\bph de\b`,
  String.raw`\bdepartamento (?:\d|[a-z]$)`,
  String.raw`\d{3,5},? ${DOOR}`,
].join('|'));
const HOME_ADDRESS = new RegExp([UNIT, DOOR, String.raw`\b(?:departamento|ph|casa \d)`].join('|'));
// También hay salas que se llaman así: Casa Brandon, La Casa del Árbol.
const MAYBE_HOME = new RegExp(String.raw`^(?:(?:la|el) )?(?:(?:${HOUSE}|lo) de(?:l)?\b|(?:${HOUSE})$)|^[^\d]+ \d{4,5}$`);
export const HOME_ERROR = 'Tiene que ser un lugar abierto al público, no una casa.';

/** El nombre puede ser de una sala o de una casa particular: hay que preguntar. */
export const maybeHome = (selection: Selection): boolean =>
  selection.kind === 'pin' && MAYBE_HOME.test(fold(selection.name));
// Un toque pegado a una sala conocida la elige, en vez de pedir su nombre.
const MARKER_TOUCH = 15;

export function fromVenue(venue: Venue | null): Selection {
  if (!venue) return { kind: 'none' };
  const known = venues.find((v) => v.id === venue.id);
  if (known) return { kind: 'venue', venue: known };
  return {
    kind: 'pin',
    pin: { lat: venue.lat, lng: venue.lng },
    name: venue.name,
    address: venue.address === NO_ADDRESS ? '' : venue.address,
  };
}

/** `name` propone el nombre de un punto nuevo. */
export function movePin(current: Selection, pin: Pin, name = ''): Selection {
  const touched = venues.find((v) => distanceMeters(v, pin) < MARKER_TOUCH);
  if (touched) return { kind: 'venue', venue: touched };
  return current.kind === 'pin' ? { ...current, pin } : { kind: 'pin', pin, name, address: '' };
}

export function validatePlace(selection: Selection): PlaceErrors {
  if (selection.kind === 'none') return { pin: 'Tocá el mapa para marcar el lugar.' };
  if (selection.kind === 'venue') return {};
  const errors: PlaceErrors = {};
  if (!isInCaba(selection.pin.lat, selection.pin.lng)) errors.pin = 'Por ahora solo hay fechas en CABA.';
  if (selection.name.trim().length < 3) errors.name = 'Escribí el nombre del lugar.';
  else if (!hasLetterOrNumber(selection.name)) errors.name = 'Usá al menos una letra o un número.';
  else if (publicTextError(selection.name)) errors.name = publicTextError(selection.name)!;
  else if (HOME_NAME.test(fold(selection.name))) errors.name = HOME_ERROR;
  if (HOME_ADDRESS.test(fold(selection.address))) errors.address = 'Escribí solo calle y altura, sin piso ni departamento.';
  else if (publicTextError(selection.address)) errors.address = 'Escribí solo calle y altura.';
  return errors;
}

export function toVenue(selection: Selection): Venue | null {
  if (selection.kind === 'none') return null;
  if (selection.kind === 'venue') return selection.venue;
  const { lat, lng } = selection.pin;
  return {
    id: `pin-${lat.toFixed(5)},${lng.toFixed(5)}`,
    name: selection.name.trim(),
    address: selection.address.trim() || NO_ADDRESS,
    area: 'CABA',
    lat,
    lng,
  };
}
