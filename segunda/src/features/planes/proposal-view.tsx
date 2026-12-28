import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionSheet, Button, Header, IconButton, Screen, TextButton, Txt, useToast } from '@/components';
import type { Gig } from '@/data/types';
import { usePersonActions } from '@/features/seguridad/use-person-actions';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { refusalLabels, selectPlanPeople, useActions, type Plan } from '@/store';
import { spacing } from '@/theme';
import { ChangeNotice } from './change-notice';
import { GigLine, PeopleList, SimulatedNote, StatusText } from './parts';
import { useStopSearch } from './use-stop-search';

export function ProposalView({ plan, gig }: { plan: Plan; gig: Gig }) {
  const { acceptProposal, declineProposal } = useActions();
  const toast = useToast();
  const { cancel, withdraw } = useStopSearch(plan);
  const actions = usePersonActions(plan);
  const [menu, setMenu] = useState(false);
  const people = selectPlanPeople(plan);
  const waiting = plan.status === 'waiting';
  const pair = plan.mode === 'one';

  const accept = () => {
    const result = acceptProposal(plan.id);
    if (!result.ok) toast(refusalLabels[result.reason]);
  };

  return (
    <Screen
      testID="proposal"
      header={<Header title="Propuesta" right={<IconButton icon="more" label="Más opciones" onPress={() => setMenu(true)} />} />}
      footer={waiting ? (
        <>
          <Button label="Seguir mirando fechas" variant="secondary" onPress={() => router.dismissTo(routes.fechas)} />
          <View style={{ alignItems: 'center' }}>
            <TextButton label="Retirar mi respuesta" color="sub" onPress={() => void withdraw()} testID="withdraw" />
          </View>
        </>
      ) : (
        <>
          <Txt variant="small" color="sub">Tu respuesta es privada. Si pasás, no le avisamos a nadie.</Txt>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button label="Paso" variant="secondary" onPress={() => declineProposal(plan.id, plan.proposal!.id)} testID="decline" style={{ flex: 1 }} />
            <Button label="Aceptar" onPress={accept} testID="accept" style={{ flex: 1.6 }} />
          </View>
        </>
      )}
    >
      <GigLine gig={gig} />
      <ChangeNotice plan={plan} gig={gig} inline={waiting} />
      {waiting ? (
        <StatusText title="Esperando respuestas">
          {pair ? 'Ya aceptaste. Si la otra persona también, se abre el chat.' : 'Ya aceptaste. Si aceptan todos, se abre el chat.'}
        </StatusText>
      ) : (
        <StatusText title={pair ? 'Irías con una persona' : `Serían ${people.length + 1} con vos`}>
          {pair ? 'El chat se abre si aceptan los dos.' : 'El chat se abre si aceptan todos.'}
        </StatusText>
      )}
      <SimulatedNote />
      <PeopleList people={people} gig={gig} onOptions={actions.openPerson} />
      {actions.sheets}
      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        actions={[
          { label: 'Bloquear o reportar', icon: 'flag', onPress: actions.openPlan },
          { label: 'Consejos de seguridad', icon: 'shield', onPress: () => openRoute(routes.seguridad) },
          { label: 'Cancelar búsqueda', icon: 'close', destructive: true, onPress: () => void cancel() },
        ]}
      />
    </Screen>
  );
}
