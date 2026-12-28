import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Divider, Header, ListRow, Screen, Sheet, Txt, useConfirm, useToast } from '@/components';
import type { Gig } from '@/data/types';
import { usePersonActions } from '@/features/seguridad/use-person-actions';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import {
  needsReconfirm, noticeLabels, planStatusLabel, selectCanLeave, selectCanSearch, selectChat, selectPlanForGig, selectPlanPeople,
  useActions, useNow, useStore, type Plan,
} from '@/store';
import { spacing } from '@/theme';
import { ChangeNotice } from './change-notice';
import { GigTop, Notice, PeopleList, SimulatedNote, StatusText } from './parts';
import { useRestartSearch } from './searching-view';
import { planShareText, sharePlan } from './share-plan';
import { useLeavePlan } from './use-leave-plan';

function openMap(gig: Gig) {
  const query = encodeURIComponent([gig.venue.name, gig.venue.address, 'Buenos Aires'].filter(Boolean).join(', '));
  return Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
}

function MeetingPoint({ gig }: { gig: Gig }) {
  const toast = useToast();
  return (
    <View style={{ paddingTop: spacing.lg, paddingBottom: spacing.sm }}>
      <Txt variant="heading">Dónde encontrarse</Txt>
      <ListRow
        icon="pin"
        title={`En la puerta de ${gig.venue.name}`}
        subtitle={[gig.venue.address, gig.venue.area].filter(Boolean).join(', ')}
        accessibilityLabel={`En la puerta de ${gig.venue.name}. ${gig.venue.address}. Ver en el mapa`}
        onPress={() => {
          openMap(gig).catch(() => toast('No pudimos abrir el mapa.'));
        }}
      />
      <Txt variant="small" color="sub">
        Si prefieren otro punto, que sea público y con gente cerca. Mejor no ir a una casa ni compartir direcciones.
      </Txt>
    </View>
  );
}

export function PlanDetail({ plan, gig }: { plan: Plan; gig: Gig }) {
  const now = useNow();
  const { continueAsPair, dismissNotice, reconfirmPlan } = useActions();
  const chat = useStore((s) => (plan.chatId ? selectChat(s, plan.chatId) : null));
  const canSearch = useStore((s) => selectCanSearch(s, gig, now));
  const canLeave = useStore((s) => selectCanLeave(s, plan));
  const current = useStore((s) => selectPlanForGig(s, gig.id));
  const confirm = useConfirm();
  const toast = useToast();
  const actions = usePersonActions(plan);
  const restart = useRestartSearch(plan);
  const leave = useLeavePlan(plan, gig);
  const [manualShare, setManualShare] = useState(false);

  const blockedIds = useStore((s) => s.blockedIds);
  const people = selectPlanPeople(plan).filter((p) => !blockedIds.includes(p.id));
  const cancelled = gig.status === 'cancelled';
  const reconfirm = needsReconfirm(plan, gig);
  const ended = plan.status === 'ended';
  const paused = plan.status === 'paused';
  const going = plan.status === 'confirmed' && !cancelled;
  const showPeople = people.length > 0 && (!ended || plan.endReason === 'done');
  const chatReadable = chat !== null && chat.status !== 'closed';

  const findAnother = async () => {
    const accepted = await confirm({
      title: '¿Buscar otro grupo?',
      message: 'Salís de este plan, perdés el acceso al chat y empezamos una búsqueda nueva para la misma fecha.',
      confirmLabel: 'Salir y buscar',
    });
    if (accepted) restart('group');
  };

  const share = async () => {
    const result = await sharePlan(gig);
    if (result === 'copied') toast('Copiamos el texto. Pegalo en un mensaje.');
    if (result === 'manual') setManualShare(true);
  };

  const status = cancelled
    ? { title: 'Se canceló la fecha', text: chat?.status !== 'open' ? undefined : 'Pueden seguir hablando en el chat o cerrar el plan.' }
    : paused
      ? plan.pairAccepted
        ? { title: 'Esperando a la otra persona', text: 'Ya aceptaste seguir de a dos. El chat se abre si la otra persona también acepta.' }
        : { title: 'Quedaron dos', text: 'El chat está en pausa. Solo sigue si los dos aceptan ir de a dos. Si no querés, podés salir sin dar motivos.' }
      : ended
        ? { title: plan.notice === 'pair-dissolved' ? 'El plan no siguió' : planStatusLabel(plan), text: plan.notice === 'pair-dissolved' ? noticeLabels[plan.notice] : endedText(plan.endReason) }
        : reconfirm
          ? { title: '¿Seguís en el plan?', text: 'Fijate si podés en el nuevo horario. Si no, podés salir.' }
          : { title: 'Plan confirmado', text: plan.mode === 'one' ? 'Van de a dos.' : `Son ${people.length + 1} con vos.` };

  const openChat = (variant: 'primary' | 'secondary') =>
    chatReadable ? (
      <Button
        label={chat.status === 'archived' ? 'Ver chat archivado' : 'Abrir chat'}
        icon="chat" variant={variant} testID="open-chat"
        onPress={() => openRoute(routes.chat(chat.id))}
      />
    ) : null;

  const footer = ended ? (
    canSearch && !current ? (
      <Button label="Buscar de nuevo" onPress={() => router.replace(routes.buscar(gig.id))} testID="search-again" />
    ) : openChat('secondary')
  ) : cancelled ? (
    <>
      {openChat('secondary')}
      <Button label="Cerrar plan" variant="destructive" onPress={() => void leave()} testID="leave" />
    </>
  ) : reconfirm ? (
    <>
      <Button
        label="Sigo en el plan" testID="reconfirm"
        onPress={() => {
          reconfirmPlan(plan.id);
          toast('Listo, seguís con el nuevo horario.');
        }}
      />
      <Button label="No puedo, salir del plan" variant="secondary" onPress={() => void leave()} testID="leave-change" />
    </>
  ) : paused ? (plan.pairAccepted && !canSearch ? null : (
    <>
      {plan.pairAccepted ? null : (
        <Button label="Seguir de a dos" onPress={() => continueAsPair(plan.id)} testID="continue-pair" />
      )}
      {canSearch ? (
        <Button label="Buscar otro grupo" variant="secondary" onPress={() => void findAnother()} testID="find-another" />
      ) : null}
    </>
  )) : openChat('primary');

  return (
    <Screen testID="plan-detail" header={<Header title="Tu plan" />} footer={footer}>
      <GigTop gig={gig} dimmed={cancelled} />
      <ChangeNotice plan={plan} gig={gig} />
      {plan.notice === 'group-changed' && plan.status === 'confirmed' ? (
        <Notice
          icon="group" title={noticeLabels['group-changed']} message={`Ahora son ${people.length + 1} con vos.`}
          action={{ label: 'Entendido', onPress: () => dismissNotice(plan.id) }}
        />
      ) : null}
      <StatusText title={status.title}>{status.text}</StatusText>
      {ended || cancelled ? null : <SimulatedNote />}

      {showPeople ? (
        <>
          <Divider />
          <PeopleList people={people} gig={gig} onOptions={actions.openPerson} />
        </>
      ) : null}

      {going ? (
        <>
          <Divider />
          <MeetingPoint gig={gig} />
        </>
      ) : null}

      <Divider />
      {going ? (
        <>
          <ListRow
            icon="share" title="Compartir mi plan" testID="share-plan"
            subtitle="Avisale a alguien de confianza adónde vas. No incluye datos de las otras personas."
            onPress={() => void share()}
          />
          <Divider />
        </>
      ) : null}
      {!ended && !cancelled ? (
        <>
          <ListRow
            icon="shield" title="Consejos de seguridad" testID="safety"
            subtitle="Resolvé tu vuelta antes de salir. Si algo no te cierra, podés irte."
            onPress={() => openRoute(routes.seguridad)}
          />
          <Divider />
        </>
      ) : null}
      <ListRow icon="flag" title={actions.hasPeople ? 'Bloquear o reportar' : 'Reportar'} onPress={actions.openPlan} testID="block-report" />
      {canLeave && !cancelled ? (
        <>
          <Divider />
          <ListRow icon="leave" title="Salir del plan" destructive onPress={() => void leave()} testID="leave" />
        </>
      ) : null}

      {actions.sheets}
      <Sheet visible={manualShare} onClose={() => setManualShare(false)} title="Copiá este texto">
        <Txt selectable style={{ paddingBottom: spacing.lg }}>{planShareText(gig)}</Txt>
        <Button label="Listo" variant="secondary" onPress={() => setManualShare(false)} />
      </Sheet>
    </Screen>
  );
}

function endedText(reason: Plan['endReason']): string | undefined {
  switch (reason) {
    case 'cancelled': return 'Ya no buscamos para esta fecha.';
    case 'left': return 'Ya no tenés acceso al chat. Podés reportar lo que haya pasado.';
    case 'blocked': return 'El plan terminó y el chat está cerrado.';
    case 'dissolved': return 'El chat está cerrado.';
    case 'expired': return 'La fecha empezó antes de que se armara un plan.';
    case 'done': return 'Si pasó algo, todavía podés reportarlo.';
    default: return undefined;
  }
}
