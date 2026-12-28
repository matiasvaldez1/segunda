import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { Divider, EmptyState, ErrorState, Header, IconButton, Logo, Screen, TextButton, Txt } from '@/components';
import { genres, labelOf } from '@/data/catalog';
import { agendaInfo } from '@/data/gigs';
import type { GenreId, Gig } from '@/data/types';
import { daysFrom, genreCounts, monthsOf, nextDay, previousDay, selectVisibleAgenda, weeksFrom } from '@/features/fechas/agenda';
import { joinEs } from '@/features/planes/affinity';
import { AgendaRow, AgendaSkeleton } from '@/features/fechas/agenda-row';
import { GenreFilter } from '@/features/fechas/genre-filter';
import { WeekStrip } from '@/features/fechas/week-strip';
import { dayKey, formatDate, formatDayLong, formatDayRelative, type DayKey } from '@/lib/dates';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { selectAgendaAge, useActions, useAppState, useNow } from '@/store';
import { NARROW, spacing } from '@/theme';

const RETRY_MS = 600;
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const readOn = formatDate(dayKey(agendaInfo.fetchedAt));
const openGig = (gig: Gig) => openRoute(routes.fecha(gig.id));

export default function FechasScreen() {
  const now = useNow();
  const state = useAppState();
  const { setNetwork } = useActions();
  const [picked, setPicked] = useState<DayKey | null>(null);
  const [genre, setGenre] = useState<GenreId | null>(null);
  const [loading, setLoading] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Con texto muy grande o mucho zoom, el logo y el botón con texto no entran en la misma línea.
  const { fontScale, width } = useWindowDimensions();
  const tight = fontScale > 1.4 || width < NARROW;
  const addGig = () => openRoute(routes.sumar);

  const today = dayKey(now);
  const selected = picked && picked > today ? picked : today;
  const agenda = useMemo(() => selectVisibleAgenda(state, now, genre), [state, now, genre]);
  const counts = useMemo(() => new Map(agenda.days.map((d) => [d.key, d.gigs.length])), [agenda]);
  // Ni el largo de la tira ni las cantidades por género dependen del filtro.
  const allDays = useMemo(() => selectVisibleAgenda(state, now, null).days, [state, now]);
  const weeks = useMemo(() => weeksFrom(now, allDays), [allDays, now]);
  const byGenre = useMemo(() => genreCounts(allDays), [allDays]);
  const days = daysFrom(agenda.days, selected);
  const months = useMemo(() => monthsOf(agenda.days), [agenda]);
  const upcoming = nextDay(agenda.days, selected);
  // Con filtro y nada más adelante, la última que ya quedó atrás.
  const target = upcoming ?? (genre ? previousDay(agenda.days, selected) : null);
  const emptyWeek = weeks.find((week) => week.includes(selected))?.every((key) => !counts.get(key));
  const age = selectAgendaAge(now);
  const label = genre ? labelOf(genres, genre) : null;

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      setNetwork('normal');
      setLoading(false);
    }, RETRY_MS);
    return () => clearTimeout(timer);
  }, [loading, setNetwork]);

  const toTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const selectDay = useCallback((key: DayKey) => {
    setPicked(key);
    toTop();
  }, []);
  const selectGenre = (next: GenreId | null) => {
    setGenre(next);
    toTop();
  };

  const content = () => {
    if (loading) return <AgendaSkeleton />;
    if (agenda.status === 'error') {
      return (
        <View style={{ paddingHorizontal: spacing.lg }}>
          <ErrorState title="No pudimos cargar las fechas" message="Probá de nuevo." onRetry={() => setLoading(true)} />
        </View>
      );
    }
    if (agenda.total === 0) {
      return (
        <View style={{ paddingHorizontal: spacing.lg }}>
          {label ? (
            <EmptyState
              title={`No hay fechas de ${label.toLowerCase()}`}
              action={{ label: 'Quitar filtro', onPress: () => selectGenre(null) }}
            />
          ) : age.over && state.network !== 'empty' ? (
            <EmptyState
              title="Ya pasaron todas las fechas"
              message={`La última que cargamos fue la del ${lowerFirst(formatDayLong(agendaInfo.lastDay ?? today))}. Falta actualizar la agenda.`}
              action={{ label: 'Sumar fecha', onPress: addGig }}
            />
          ) : (
            <EmptyState
              title="Todavía no hay fechas"
              message="Si sabés de una, sumala."
              action={{ label: 'Sumar fecha', onPress: addGig }}
            />
          )}
        </View>
      );
    }
    const outdated = age.over
      ? 'Las fechas que cargamos ya pasaron. Falta actualizar la agenda.'
      : age.stale ? `Agenda leída el ${readOn}. Puede haber cambios: confirmá en la página de cada fecha.` : null;
    const span = emptyWeek ? 'esta semana' : 'este día';
    const rows = days.map((day, index) => (
      <View key={day.key}>
        <View
          style={{
            minHeight: index === 0 ? 44 : 32,
            marginTop: index === 0 ? 6 : spacing.md,
            paddingLeft: spacing.lg,
            paddingRight: genre ? 6 : spacing.lg,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
          }}
        >
          <Txt variant="heading" style={{ flexShrink: 1 }}>{formatDayRelative(day.key, now)}</Txt>
          {index === 0 ? <GenreFilter value={genre} counts={byGenre} onChange={selectGenre} /> : null}
        </View>
        {day.gigs.map((gig) => <AgendaRow key={gig.id} gig={gig} now={now} onPress={openGig} />)}
        {day.gigs.length === 0 ? (
          <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
            <Txt color="sub">{label ? `No hay fechas de ${label.toLowerCase()} ${span}.` : `No hay fechas ${span}.`}</Txt>
            <View style={{ alignItems: 'flex-start' }}>
              {target ? (
                <TextButton
                  label={`Ir al ${lowerFirst(formatDayLong(target))}`} icon="arrow" color="green"
                  onPress={() => selectDay(target)} testID="next-day"
                />
              ) : null}
              {upcoming ? null : genre ? (
                <TextButton label="Quitar filtro" color="green" onPress={() => selectGenre(null)} />
              ) : selected !== today ? (
                <TextButton label="Volver a hoy" color="green" onPress={() => selectDay(today)} />
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    ));
    return (
      <>
        {outdated ? (
          <Txt variant="small" color="sub" style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>{outdated}</Txt>
        ) : null}
        {rows}
        <Txt variant="small" color="sub" style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xl }}>
          {`Fechas reales, tomadas de ${joinEs(agendaInfo.sites)} el ${readOn}. Pueden cambiar. Segunda no tiene relación con las salas. La gente que busca es simulada.`}
        </Txt>
      </>
    );
  };

  return (
    <Screen
      bottomInset={false}
      scroll={false}
      padded={false}
      header={
        <Header
          variant="root"
          right={tight
            ? <IconButton icon="plus" label="Sumar fecha" onPress={addGig} />
            : <TextButton icon="plus" label="Sumar fecha" onPress={addGig} />}
        >
          <Logo />
        </Header>
      }
    >
      <WeekStrip weeks={weeks} selected={selected} counts={loading || agenda.status === 'error' ? null : counts} months={months} onSelect={selectDay} />
      <View style={{ height: spacing.md }} />
      <Divider />
      <ScrollView
        ref={scroll}
        indicatorStyle="white"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        testID="agenda-scroll"
      >
        {content()}
      </ScrollView>
    </Screen>
  );
}
