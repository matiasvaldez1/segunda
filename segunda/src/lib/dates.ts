// Buenos Aires es UTC-3 fijo, sin horario de verano: aritmética directa y sin depender de Intl.
const OFFSET = 3 * 3_600_000;
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export type DayKey = string;

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

const pad = (n: number) => String(n).padStart(2, '0');

function wall(at: number) {
  const d = new Date(at - OFFSET);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

export function dayKey(at: number): DayKey {
  const w = wall(at);
  return `${w.year}-${pad(w.month + 1)}-${pad(w.day)}`;
}

/** La noche a la que pertenece un horario: lo que arranca antes de las 6 es del día anterior. */
export function nightKey(at: number): DayKey {
  return dayKey(at - 6 * HOUR);
}

export function epochDay(key: DayKey): number {
  return Math.round(Date.parse(`${key}T00:00:00Z`) / DAY);
}

export function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(at) && new Date(at).toISOString().startsWith(value);
}

export function addDays(key: DayKey, days: number): DayKey {
  return new Date((epochDay(key) + days) * DAY).toISOString().slice(0, 10);
}

export function instant(key: DayKey, time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return epochDay(key) * DAY + OFFSET + h * HOUR + m * 60_000;
}

/** El selector nativo trabaja en la zona del teléfono; se conserva la hora elegida y se la lee como hora de Buenos Aires. */
export function deviceDateToInstant(date: Date): number {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()) + OFFSET
  );
}

export function instantToDeviceDate(at: number): Date {
  const w = wall(at);
  return new Date(w.year, w.month, w.day, w.hour, w.minute);
}

/** Con espacio duro, para que la "h" no quede sola en otro renglón. */
export function formatHour(at: number): string {
  const w = wall(at);
  return w.minute === 0 ? `${w.hour}\u00a0h` : `${w.hour}:${pad(w.minute)}\u00a0h`;
}

/** Horario con el que abre el selector: hoy a las 21, o mañana si ya pasaron. */
export function nextEvening(now: number): number {
  const today = instant(dayKey(now), '21:00');
  return today > now ? today : today + DAY;
}

export function formatClock(at: number): string {
  const w = wall(at);
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

/** "26 de diciembre" */
export function formatDate(key: DayKey): string {
  const p = dayParts(key);
  return `${p.day} de ${p.month}`;
}

export function dayParts(key: DayKey) {
  const w = wall(instant(key, '12:00'));
  return {
    weekday: WEEKDAYS[w.weekday]!,
    weekdayShort: WEEKDAYS_SHORT[w.weekday]!,
    day: w.day,
    month: MONTHS[w.month]!,
    year: w.year,
  };
}

/** "Viernes 18 de septiembre". Con `now`, suma el año si no es el actual. */
export function formatDayLong(key: DayKey, now?: number): string {
  const p = dayParts(key);
  const year = now === undefined || p.year === wall(now).year ? '' : ` de ${p.year}`;
  return `${p.weekday} ${p.day} de ${p.month}${year}`;
}

/** "Hoy", "Mañana" o "Viernes 18 de septiembre" */
export function formatDayRelative(key: DayKey, now: number): string {
  const diff = epochDay(key) - epochDay(dayKey(now));
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  return formatDayLong(key);
}

/** "Viernes 18 de septiembre · 20 h". Con `now`, suma el año si no es el actual. */
export function formatDateTime(at: number, now?: number): string {
  return `${formatDayLong(dayKey(at), now)} · ${formatHour(at)}`;
}
