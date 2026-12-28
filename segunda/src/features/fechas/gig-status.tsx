import { View } from 'react-native';

import { Button, TextButton, Txt } from '@/components';
import { labelOf, modes } from '@/data/catalog';
import type { Gig, Mode } from '@/data/types';
import { ModeOptions } from '@/features/planes/mode-options';
import { useCorrectGig } from '@/features/sumar/use-correct-gig';
import { useWithdrawGig } from '@/features/sumar/use-withdraw-gig';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { gigPhase, isEditable, needsReconfirm, noticeLabels, planStatusLabel, seekersLabel, useAppState } from '@/store';
import type { Plan } from '@/store/types';
import { spacing } from '@/theme';

const planHints: Partial<Record<Plan['status'], string>> = {
  searching: 'Te avisamos cuando haya una propuesta.',
  proposed: 'Mirala y decidí si te sumás.',
  waiting: 'El chat se abre cuando acepten todas las personas.',
  paused: 'Quedaron dos personas en el grupo.',
};

const planActions: Record<Exclude<Plan['status'], 'ended'>, string> = {
  searching: 'Ver búsqueda',
  proposed: 'Ver propuesta',
  waiting: 'Ver búsqueda',
  confirmed: 'Ver plan',
  paused: 'Ver plan',
};

function StatusText({ title, message }: { title: string; message?: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variant="heading">{title}</Txt>
      {message ? <Txt color="sub">{message}</Txt> : null}
    </View>
  );
}

type Props = { gig: Gig; plan: Plan | null; now: number; mode: Mode; onMode: (mode: Mode) => void };

/** Lo que se puede hacer con la fecha: elegir con quién ir, o en qué quedó. */
export function GigStatus({ gig, plan, now, mode, onMode }: Props) {
  const state = useAppState();
  const phase = gigPhase(gig, now);

  if (gig.status === 'cancelled') return <StatusText title="Se canceló la fecha" />;
  if (phase !== 'upcoming' && (gig.status === 'pending' || gig.status === 'rejected')) {
    return (
      <StatusText
        title={phase === 'past' ? 'Esta fecha ya pasó' : 'Ya empezó'}
        message={gig.status === 'pending' ? 'No se llegó a revisar.' : 'No se aprobó.'}
      />
    );
  }
  if (gig.status === 'pending') {
    return (
      <StatusText
        title="Pendiente"
        message={`Solo la ves vos: en esta versión no se comparte ni la revisa nadie.${gig.alsoSeeking ? ' Cuando se apruebe, empezás a buscar segunda.' : ''}`}
      />
    );
  }
  if (gig.status === 'rejected') return <StatusText title="No se aprobó" message={gig.rejectionReason} />;
  if (plan && needsReconfirm(plan, gig)) {
    return <StatusText title="Cambió el horario" message="Antes de seguir, confirmá si te sirve el nuevo." />;
  }
  if (plan) {
    const hint = plan.status === 'searching' && plan.notice
      ? noticeLabels[plan.notice]
      : plan.stalled ? 'La búsqueda sigue abierta.' : planHints[plan.status];
    return (
      <View style={{ gap: spacing.xs }}>
        <Txt variant="heading" color="green">{planStatusLabel(plan)}</Txt>
        <Txt color="sub">{[`${labelOf(modes, plan.mode)}.`, hint].filter(Boolean).join(' ')}</Txt>
      </View>
    );
  }
  if (phase === 'past') return <StatusText title="Esta fecha ya pasó" />;
  if (phase === 'started') return <StatusText title="Ya empezó" message="No se puede buscar segunda para esta fecha." />;

  const seekers = seekersLabel(state, gig);
  return (
    <View>
      <Txt variant="heading">¿Con quién querés ir?</Txt>
      {seekers ? <Txt variant="small" color="sub" style={{ marginTop: 2 }}>{`${seekers}. Es simulado: no hay gente real.`}</Txt> : null}
      <View style={{ marginTop: spacing.xs }}><ModeOptions value={mode} onChange={onMode} /></View>
    </View>
  );
}

/** La acción fija de abajo, o null si no hay ninguna. */
export function useGigAction(gig: Gig | null, plan: Plan | null, now: number, onSearch: () => void) {
  const correct = useCorrectGig();
  const withdraw = useWithdrawGig();
  if (!gig) return null;
  if (isEditable(gig)) {
    const upcoming = gigPhase(gig, now) === 'upcoming';
    if (!upcoming && gig.status === 'rejected') return null;
    return (
      <>
        {upcoming ? <Button label="Corregir" onPress={() => void correct(gig)} /> : null}
        {gig.status === 'pending' ? (
          <View style={{ alignItems: 'center' }}>
            <TextButton label="Borrar esta fecha" icon="trash" color="danger" onPress={() => void withdraw(gig)} testID="gig-withdraw" />
          </View>
        ) : null}
      </>
    );
  }
  if (plan && plan.status !== 'ended') {
    const change = gig.status === 'cancelled' || needsReconfirm(plan, gig);
    const open = () => {
      if (change) openRoute(routes.plan(plan.id));
      else if (plan.status === 'proposed') openRoute(routes.propuesta(plan.id));
      else if (plan.status === 'confirmed' || plan.status === 'paused') openRoute(routes.plan(plan.id));
      else openRoute(routes.buscar(gig.id));
    };
    return <Button label={change ? 'Ver plan' : planActions[plan.status]} icon="arrow" onPress={open} testID="gig-action" />;
  }
  if (gig.status === 'cancelled' || gigPhase(gig, now) !== 'upcoming') return null;
  return <Button label="Busco segunda" icon="arrow" onPress={onSearch} testID="gig-action" />;
}
