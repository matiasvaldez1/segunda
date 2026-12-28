import { agendaGigById, agendaGigs } from '@/data/gigs';
import { DAY, HOUR, dayKey, deviceDateToInstant, formatClock, formatDateTime, formatDayRelative, formatHour, instant, instantToDeviceDate, nextEvening, nightKey } from '@/lib/dates';
import { changeGig, gigPhase, initialState, saveProfile, startSearch } from '@/store/engine';
import { seekersLabel, selectAgenda, selectAgendaAge, selectGig } from '@/store/selectors';
import type { AppState } from '@/store/types';
import { NOW, profile } from './helpers';

test('usa el día de Buenos Aires y no el UTC', () => {
  expect(dayKey(Date.parse('2026-12-29T02:30:00Z'))).toBe('2026-12-28');
  expect(dayKey(Date.parse('2026-12-29T03:00:00Z'))).toBe('2026-12-29');
  expect(instant('2026-12-28', '20:00')).toBe(Date.parse('2026-12-28T23:00:00Z'));
});

test('formatos', () => {
  expect(formatDateTime(instant('2026-09-18', '20:00'))).toBe('Viernes 18 de septiembre · 20\u00a0h');
  expect(formatDateTime(instant('2026-12-31', '20:00'), NOW)).toBe('Jueves 31 de diciembre · 20\u00a0h');
  expect(formatDateTime(instant('2027-12-26', '20:00'), NOW)).toBe('Domingo 26 de diciembre de 2027 · 20\u00a0h');
  expect(formatHour(instant('2026-09-18', '20:30'))).toBe('20:30\u00a0h');
  expect(formatClock(instant('2026-09-18', '09:05'))).toBe('09:05');
  expect(formatDayRelative('2026-12-29', NOW)).toBe('Mañana');
});

test('la hora elegida en el teléfono se conserva como hora de Buenos Aires', () => {
  const at = deviceDateToInstant(new Date(2026, 11, 30, 21, 15));
  expect(at).toBe(instant('2026-12-30', '21:15'));
  expect(instantToDeviceDate(at).getHours()).toBe(21);
});

test('lo que empezó anoche sale de la agenda, salvo que haya un plan', () => {
  const late = agendaGigs.find((g) => g.name === 'Turno Noche')!;
  const after = late.startsAt + 3 * HOUR;
  expect(dayKey(after)).not.toBe(late.day);
  const planned = startSearch(saveProfile(initialState, profile).state, late.id, 'group', NOW).state;
  const under = (state: AppState, now: number) =>
    selectAgenda(state, now).days.find((d) => d.gigs.some((g) => g.id === late.id))?.key;
  expect(under(initialState, late.startsAt)).toBe(late.day);
  expect(under(initialState, after)).toBeUndefined();
  expect(under(planned, after)).toBe(dayKey(after));
  expect(under(planned, late.startsAt + 7 * HOUR)).toBeUndefined();
});

test('una fecha de anoche que todavía no empezó sigue bajo hoy', () => {
  const late = agendaGigs.find((g) => g.name === 'Turno Noche')!;
  const moved = changeGig(initialState, late.id, 'rescheduled', NOW);
  const now = late.startsAt + HOUR / 2;
  const first = selectAgenda(moved, now).days[0]!;
  expect(first.key).toBe(dayKey(now));
  expect(first.gigs[0]!.id).toBe(late.id);
});

test('el selector de horario arranca en una hora que no pasó', () => {
  expect(nextEvening(NOW)).toBe(instant('2026-12-28', '21:00'));
  expect(nextEvening(instant('2026-12-28', '21:00'))).toBe(instant('2026-12-29', '21:00'));
  expect(nextEvening(instant('2026-12-28', '23:30'))).toBe(instant('2026-12-29', '21:00'));
});

test('una fecha se encuentra por su id también después de pasar', () => {
  const gig = agendaGigs[0]!;
  expect(agendaGigById(gig.id)).toBe(gig);
  expect(agendaGigById('cualquiera')).toBeNull();
});

test('lo que arranca a las 23:59 o de madrugada es de esa noche', () => {
  expect(nightKey(instant('2027-01-16', '23:59'))).toBe('2027-01-16');
  expect(nightKey(instant('2027-01-17', '01:00'))).toBe('2027-01-16');
  expect(nightKey(instant('2027-01-17', '06:00'))).toBe('2027-01-17');
  const late = agendaGigs.find((g) => g.name === 'Turno Noche')!;
  expect(late.day).toBe('2027-01-08');
  const moved = changeGig(initialState, late.id, 'rescheduled', NOW);
  expect(selectGig(moved, late.id)).toMatchObject({ startsAt: late.startsAt + HOUR, day: '2027-01-08' });
});

test('dice si no quedan fechas o si los datos son viejos', () => {
  const read = Date.parse('2026-12-26T02:31:10-03:00');
  expect(selectAgendaAge(NOW)).toEqual({ over: false, stale: false });
  expect(selectAgendaAge(read + 8 * DAY)).toEqual({ over: false, stale: true });
  expect(selectAgendaAge(instant('2027-05-21', '12:00'))).toEqual({ over: true, stale: true });
});

test('una fecha de hoy que ya empezó sigue visible y después desaparece', () => {
  const gig = agendaGigs[0]!;
  expect(gigPhase(gig, gig.startsAt - 1)).toBe('upcoming');
  expect(gigPhase(gig, gig.startsAt)).toBe('started');
  const later = gig.startsAt + 7 * 3_600_000;
  expect(gigPhase(gig, later)).toBe('past');
  expect(selectAgenda(initialState, later).days.flatMap((d) => d.gigs).some((g) => g.id === gig.id)).toBe(false);
});

test('el contador no da el número con 1 o 2 personas', () => {
  const gig = agendaGigs[0]!;
  const label = (baseSeekers: number) => seekersLabel(initialState, { ...gig, baseSeekers });
  expect([0, 1, 2, 3].map(label)).toEqual([null, 'Hay gente buscando', 'Hay gente buscando', '3 buscan segunda']);
});
