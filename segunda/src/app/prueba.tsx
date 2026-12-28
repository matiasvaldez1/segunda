import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button, Divider, Header, OptionRow, Screen, TextButton, Txt, useConfirm, useToast } from '@/components';
import { formatDateTime } from '@/lib/dates';
import { pruneFlyers } from '@/lib/flyer-files';
import { routes } from '@/lib/routes';
import {
  selectCanSearch, selectGig, selectPlans, selectSavedGigs, useActions, useAppState, useNow, type NetworkCondition, type OthersBehavior,
} from '@/store';
import { spacing } from '@/theme';

const networks: { value: NetworkCondition; label: string; hint?: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'empty', label: 'Agenda vacía' },
  { value: 'offline', label: 'Sin conexión', hint: 'Los mensajes quedan sin enviar.' },
  { value: 'error', label: 'Error del servicio' },
];

const others: { value: OthersBehavior; label: string }[] = [
  { value: 'accept', label: 'Aceptan' },
  { value: 'decline', label: 'No aceptan' },
];

function Section({ title, hint, radio, children }: { title: string; hint?: string; radio?: boolean; children?: ReactNode }) {
  return (
    <View
      style={{ paddingTop: spacing.xl }}
      accessibilityRole={radio ? 'radiogroup' : undefined}
      accessibilityLabel={radio ? title : undefined}
    >
      <Txt variant="heading">{title}</Txt>
      {hint ? <Txt variant="small" color="sub" style={{ paddingTop: spacing.xs }}>{hint}</Txt> : null}
      {children}
    </View>
  );
}

function Simulation({ title, detail, actions }: {
  title: string; detail?: string; actions: { label: string; done: string; run: () => void }[];
}) {
  const toast = useToast();
  return (
    <View style={{ paddingTop: spacing.md }}>
      <Txt variant="strong">{title}</Txt>
      {detail ? <Txt variant="small" color="sub">{detail}</Txt> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl }}>
        {actions.map(({ label, done, run }) => (
          <TextButton
            key={label}
            label={label}
            onPress={() => {
              run();
              toast(done);
            }}
          />
        ))}
      </View>
    </View>
  );
}

export default function PruebaScreen() {
  const state = useAppState();
  const confirm = useConfirm();
  const now = useNow();
  const [resetting, setResetting] = useState(false);
  const {
    changeGig, reset, resolveSubmission, setNetwork, setOthers, simulateBadMessage, simulateMemberLeaves,
  } = useActions();

  const pendingGigs = state.ownGigs.filter((g) => g.status === 'pending');
  const plans = state.plans.filter((p) => p.status === 'confirmed');
  const followed = [...new Set([
    ...selectPlans(state).active.map((p) => p.gigId),
    ...selectSavedGigs(state, now).map((g) => g.id),
  ])].flatMap((id) => selectGig(state, id) ?? []).filter((g) => selectCanSearch(state, g, now));

  const startOver = async () => {
    const accepted = await confirm({
      title: '¿Empezar de cero?',
      message: 'Se borran tu perfil, planes, chats, bloqueos, reportes y fechas cargadas.',
      confirmLabel: 'Borrar todo',
      destructive: true,
    });
    if (!accepted) return;
    setResetting(true);
    await reset();
    pruneFlyers([]);
    if (router.canDismiss()) router.dismissAll();
    else router.replace(routes.onboarding());
  };

  return (
    <Screen header={<Header title="Condiciones de prueba" />}>
      <Txt color="sub">Simulan lo que en la app real depende del servidor o de otras personas.</Txt>

      <Section title="Conexión" radio>
        {networks.map((o, i) => (
          <View key={o.value}>
            {i > 0 ? <Divider /> : null}
            <OptionRow label={o.label} hint={o.hint} selected={state.chosenNetwork === o.value} onPress={() => setNetwork(o.value)} />
          </View>
        ))}
      </Section>

      <Section title="Cuando aceptás una propuesta, las otras personas" radio>
        {others.map((o, i) => (
          <View key={o.value}>
            {i > 0 ? <Divider /> : null}
            <OptionRow label={o.label} selected={state.others === o.value} onPress={() => setOthers(o.value)} />
          </View>
        ))}
      </Section>

      <Section
        title="Planes confirmados"
        hint={plans.length === 0 ? 'Cuando tengas uno, acá podés simular que alguien se baja o que llega un mensaje fuera de lugar.' : undefined}
      >
        {plans.map((plan) => (
          <Simulation
            key={plan.id}
            title={selectGig(state, plan.gigId)?.name ?? ''}
            actions={[
              { label: 'Se baja alguien', done: 'Una persona salió del plan.', run: () => simulateMemberLeaves(plan.id) },
              { label: 'Mensaje fuera de lugar', done: 'Llegó un mensaje al chat.', run: () => simulateBadMessage(plan.id) },
            ]}
          />
        ))}
      </Section>

      <Section
        title="Cambios en una fecha"
        hint={followed.length === 0 ? 'Cuando guardes una fecha o busques segunda, acá podés cambiarle el horario o cancelarla.' : undefined}
      >
        {followed.map((gig) => (
          <Simulation
            key={gig.id}
            title={gig.name}
            detail={formatDateTime(gig.startsAt)}
            actions={[
              { label: 'Correr una hora', done: 'Cambió el horario.', run: () => changeGig(gig.id, 'rescheduled') },
              { label: 'Cancelar fecha', done: 'Se canceló la fecha.', run: () => changeGig(gig.id, 'cancelled') },
            ]}
          />
        ))}
      </Section>

      <Section title="Fechas pendientes" hint={pendingGigs.length === 0 ? 'Cuando sumes una, acá podés aprobarla o rechazarla.' : undefined}>
        {pendingGigs.map((gig) => (
          <Simulation
            key={gig.id}
            title={gig.name}
            actions={[
              { label: 'Aprobar', done: 'Fecha aprobada.', run: () => resolveSubmission(gig.id, 'approved') },
              { label: 'Rechazar', done: 'Fecha rechazada.', run: () => resolveSubmission(gig.id, 'rejected') },
            ]}
          />
        ))}
      </Section>

      <Section
        title="Moderación del chat"
        hint="Para ver los avisos al enviar, probá con un teléfono, un enlace, un insulto o una amenaza."
      />

      <View style={{ paddingTop: spacing.xxl }}>
        <Button label="Empezar de cero" variant="destructive" loading={resetting} onPress={() => void startOver()} />
      </View>
    </Screen>
  );
}
