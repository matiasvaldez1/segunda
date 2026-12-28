import { router } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { Divider, EmptyState, Header, Screen, Txt } from '@/components';
import { nextStep } from '@/features/planes/next-step';
import { PlanRow } from '@/features/planes/plan-row';
import { useCorrectGig } from '@/features/sumar/use-correct-gig';
import type { Gig } from '@/data/types';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import {
  gigPhase, needsReconfirm, selectCanSearch, selectGig, selectOwnGigs, selectPlans, selectSavedGigs, selectUnread, useAppState, useNow, type Plan,
} from '@/store';
import { spacing } from '@/theme';

type Item = { plan: Plan; gig: Gig };

function ownStatus(gig: Gig, now: number): string {
  if (gig.status === 'cancelled') return 'Se canceló';
  const phase = gigPhase(gig, now);
  if (phase === 'upcoming') {
    return gig.status === 'pending' ? 'Pendiente' : gig.status === 'approved' ? 'Aprobada' : gig.rejectionReason ?? 'No se aprobó';
  }
  const over = phase === 'started' ? 'Ya empezó' : 'Ya pasó';
  return gig.status === 'pending' ? `${over}, no se llegó a revisar` : gig.status === 'rejected' ? `${over}, no se aprobó` : over;
}

function Section({ title, rows }: { title: string; rows: { key: string; node: ReactNode }[] }) {
  if (rows.length === 0) return null;
  return (
    <View style={{ paddingBottom: spacing.lg }}>
      <Txt variant="heading" style={{ paddingBottom: spacing.xs }}>{title}</Txt>
      {rows.map(({ key, node }, i) => (
        <Fragment key={key}>
          {i > 0 ? <Divider /> : null}
          {node}
        </Fragment>
      ))}
    </View>
  );
}

export default function PlanesScreen() {
  const state = useAppState();
  const now = useNow();
  const correct = useCorrectGig();
  const plans = selectPlans(state);
  const withGig = (list: Plan[]) => list.flatMap((plan): Item[] => {
    const gig = selectGig(state, plan.gigId);
    return gig ? [{ plan, gig }] : [];
  });
  const active = withGig(plans.active);
  // Una búsqueda cancelada sin propuestas no deja nada para ver ni reportar.
  const past = withGig(plans.past.filter((p) => p.endReason !== 'cancelled' || p.pastPersonIds.length > 0));
  const busy = new Set(plans.active.map((p) => p.gigId));
  const saved = selectSavedGigs(state, now).filter((g) => !busy.has(g.id));
  // Las aprobadas sin plan también se listan: si no, solo se encontrarían por día en la agenda.
  const listed = new Set([...[...active, ...past].map(({ gig }) => gig.id), ...saved.map((g) => g.id)]);
  const own = selectOwnGigs(state).filter((g) => !listed.has(g.id));
  const submitted = own.filter((g) => gigPhase(g, now) === 'upcoming');
  const missed = own.filter((g) => gigPhase(g, now) !== 'upcoming');

  const row = ({ plan, gig }: Item) => {
    const step = nextStep(plan, gig, plan.chatId ? selectUnread(state, plan.chatId) : 0);
    const toChat = step.action === 'Abrir chat' && plan.chatId;
    return {
      key: plan.id,
      node: (
        <PlanRow
          gig={gig} status={step.status} action={step.action} testID={`plan-${plan.id}`}
          onPress={() => openRoute(plan.status === 'proposed' ? routes.propuesta(plan.id) : routes.plan(plan.id))}
          onAction={toChat ? () => openRoute(routes.chat(plan.chatId!)) : undefined}
        />
      ),
    };
  };
  const needsAnswer = ({ plan, gig }: Item) =>
    needsReconfirm(plan, gig) || gig.status === 'cancelled' || plan.status === 'proposed' ||
    (plan.status === 'paused' && !plan.pairAccepted);
  const rest = active.filter((item) => !needsAnswer(item));

  const empty = active.length + past.length + saved.length + own.length === 0;

  return (
    <Screen bottomInset={false} header={<Header variant="root" title="Mis planes" />} contentStyle={{ paddingTop: spacing.sm }}>
      {empty ? (
        <EmptyState
          title="Todavía no tenés planes"
          message="Guardá una fecha o buscá segunda para una y la vas a ver acá."
          action={{ label: 'Ver fechas', onPress: () => router.navigate(routes.fechas) }}
        />
      ) : null}
      <Section title="Esperan tu respuesta" rows={active.filter(needsAnswer).map(row)} />
      <Section title="Confirmados" rows={rest.filter((i) => ['confirmed', 'paused'].includes(i.plan.status)).map(row)} />
      <Section title="Buscando" rows={rest.filter((i) => ['searching', 'waiting'].includes(i.plan.status)).map(row)} />
      <Section
        title="Guardadas"
        rows={saved.map((gig) => {
          const open = selectCanSearch(state, gig, now);
          return {
            key: gig.id,
            node: (
              <PlanRow
                gig={gig} testID={`saved-${gig.id}`}
                status={open ? undefined : gig.status === 'cancelled' ? 'Se canceló' : 'Ya empezó'}
                action={open ? 'Buscar segunda' : undefined}
                onPress={() => openRoute(routes.fecha(gig.id))}
                onAction={open ? () => openRoute(routes.buscar(gig.id)) : undefined}
              />
            ),
          };
        })}
      />
      <Section
        title="Fechas que sumaste"
        rows={submitted.map((gig) => ({
          key: gig.id,
          node: (
            <PlanRow
              gig={gig} testID={`own-${gig.id}`}
              status={ownStatus(gig, now)}
              action={gig.status === 'rejected' ? 'Corregir' : 'Ver fecha'}
              onPress={() => {
                if (gig.status === 'rejected') void correct(gig);
                else openRoute(routes.fecha(gig.id));
              }}
            />
          ),
        }))}
      />
      <Section
        title="Anteriores"
        rows={[
          ...past.map(row),
          ...missed.map((gig) => ({
            key: gig.id,
            node: (
              <PlanRow
                gig={gig} testID={`own-${gig.id}`}
                status={ownStatus(gig, now)}
                onPress={() => openRoute(routes.fecha(gig.id))}
              />
            ),
          })),
        ]}
      />
    </Screen>
  );
}
