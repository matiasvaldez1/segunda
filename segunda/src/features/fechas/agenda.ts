import type { GenreId, Gig } from '@/data/types';
import { addDays, dayKey, dayParts, epochDay, type DayKey } from '@/lib/dates';
import { agendaDay, gigPhase, isEditable, selectAgenda, selectOwnGigs } from '@/store';
import type { AppState } from '@/store/types';

export type AgendaDay = { key: DayKey; gigs: Gig[] };

/** La agenda pública más las fechas propias sin aprobar, que solo ve quien las cargó. */
export function selectVisibleAgenda(state: AppState, now: number, genre: GenreId | null) {
  const agenda = selectAgenda(state, now, genre);
  if (agenda.status === 'error') return agenda;
  // Las fechas propias no llevan género, así que un filtro activo las deja afuera.
  const own = genre ? [] : selectOwnGigs(state).filter((g) => isEditable(g) && gigPhase(g, now) !== 'past');
  const byDay = new Map(agenda.days.map((d) => [d.key, d.gigs]));
  own.forEach((g) => {
    const day = agendaDay(g, now);
    byDay.set(day, [...(byDay.get(day) ?? []), g]);
  });
  return {
    status: agenda.status,
    total: agenda.total + own.length,
    days: [...byDay]
      .map(([key, gigs]) => ({ key, gigs: [...gigs].sort((a, b) => a.startsAt - b.startsAt) }))
      .sort((a, b) => a.key.localeCompare(b.key)),
  };
}

const MAX_WEEKS = 53;

/** Semanas corridas desde hoy, siempre completas, hasta cubrir la última fecha. */
export function weeksFrom(now: number, days: AgendaDay[]): DayKey[][] {
  const today = dayKey(now);
  const last = days.at(-1)?.key ?? today;
  const weeks = Math.min(MAX_WEEKS, Math.max(2, Math.ceil((epochDay(last) - epochDay(today) + 1) / 7)));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(today, w * 7 + d)));
}

/** "Diciembre", o "Diciembre y enero" si la semana cruza de mes. */
export function weekMonths(week: DayKey[]): string {
  const months = [...new Set(week.map((key) => dayParts(key).month))].join(' y ');
  return months.charAt(0).toUpperCase() + months.slice(1);
}

export type AgendaMonth = { key: string; label: string; count: number; first: DayKey };

/** Los meses con fechas, para saltar sin pasar semana por semana. */
export function monthsOf(days: AgendaDay[]): AgendaMonth[] {
  const months = new Map<string, AgendaMonth>();
  for (const { key, gigs } of days) {
    if (gigs.length === 0) continue;
    const id = key.slice(0, 7);
    const { month, year } = dayParts(key);
    const current = months.get(id) ?? { key: id, label: `${month.charAt(0).toUpperCase()}${month.slice(1)} de ${year}`, count: 0, first: key };
    months.set(id, { ...current, count: current.count + gigs.length });
  }
  return [...months.values()];
}

export function genreCounts(days: AgendaDay[]): Map<GenreId, number> {
  const counts = new Map<GenreId, number>();
  days.forEach((d) => d.gigs.forEach((g) => g.genres.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1))));
  return counts;
}

export const nextDay = (days: AgendaDay[], after: DayKey): DayKey | null =>
  days.find((d) => d.key > after && d.gigs.length > 0)?.key ?? null;

export const previousDay = (days: AgendaDay[], before: DayKey): DayKey | null =>
  days.findLast((d) => d.key < before && d.gigs.length > 0)?.key ?? null;

/** El día elegido, aunque no tenga fechas, y después solo los días con algo para mostrar. */
export function daysFrom(days: AgendaDay[], selected: DayKey): AgendaDay[] {
  return [
    days.find((d) => d.key === selected) ?? { key: selected, gigs: [] },
    ...days.filter((d) => d.key > selected && d.gigs.length > 0),
  ];
}
