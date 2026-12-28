import { agenda } from '@/data/agenda.generated';
import { genres } from '@/data/catalog';
import { coversFor } from '@/data/covers';
import { flyers } from '@/data/flyers.generated';
import { isInCaba, venues } from '@/data/venues';
import { isDayKey } from '@/lib/dates';
import { normalizeTicketUrl } from '@/lib/ticket-url';

// Controla la forma de los datos publicados, sea cual sea la agenda del momento.
test('cada fecha publicada tiene id, sala, día, hora, fuente y enlace válidos', () => {
  expect(agenda.length).toBeGreaterThan(0);
  expect(new Set(agenda.map((e) => e.id)).size).toBe(agenda.length);
  for (const entry of agenda) {
    expect(entry.id).toMatch(/^[a-z0-9_-]+$/);
    expect(isDayKey(entry.day)).toBe(true);
    expect(entry.time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
    const venue = venues.find((v) => v.id === entry.venueId)!;
    expect(isInCaba(venue.lat, venue.lng)).toBe(true);
    expect(entry.genres.length).toBeGreaterThan(0);
    expect(entry.genres.every((g) => genres.some((o) => o.value === g))).toBe(true);
    for (const url of [entry.sourceUrl, entry.ticketUrl]) expect(normalizeTicketUrl(url)).toBe(url);
    expect(Number.isFinite(Date.parse(entry.fetchedAt))).toBe(true);
    expect(entry.name).not.toMatch(/niceto|años|caf[eé] berl/i);
  }
});

test('la edad y los artistas tomados de la ficha de entradas nombran esa fuente', () => {
  const entry = agenda.find((e) => e.id === 'konex-levitation-festarg-2027-2027-01-20');
  if (entry) expect(entry).toMatchObject({ minAge: 18, fromTicketPage: true });
  for (const e of agenda) if (e.source === 'konex' && e.minAge) expect(e.fromTicketPage).toBe(true);
});

test('cada portada corresponde al género principal, y no se repite en filas seguidas', () => {
  for (const [i, entry] of agenda.entries()) {
    expect(coversFor(entry.genres)).toContain(entry.cover);
    expect(entry.cover).not.toBe(agenda[i + 1]?.cover);
  }
});

test('cada flyer corresponde a una fecha publicada', () => {
  const ids = new Set(agenda.map((entry) => entry.id));
  for (const [id, flyer] of Object.entries(flyers)) {
    expect(ids.has(id)).toBe(true);
    expect(flyer!.ratio).toBeGreaterThan(0.5);
  }
});
