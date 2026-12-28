import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { Button, EmptyState, Header, Screen } from '@/components';
import { goBack } from '@/lib/navigation';
import { planStatusLabel, selectGig, useActions, useStore } from '@/store';
import type { Plan } from '@/store/types';
import { GigTop, StatusText } from './parts';
import { PlanDetail } from './plan-detail';
import { ProposalView } from './proposal-view';
import { SearchingView } from './searching-view';

/** iOS no tiene regiones vivas: sin esto VoiceOver no se entera de una propuesta ni de la confirmación. */
function useAnnounceStatus(status: string) {
  const focused = useIsFocused();
  const last = useRef(status);
  useEffect(() => {
    if (last.current === status) return;
    last.current = status;
    if (focused && process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(status);
  }, [focused, status]);
}

/** Muestra el plan en el estado que esté. Usar con key={plan.id}. */
export function PlanFlow({ plan }: { plan: Plan }) {
  const gig = useStore((s) => selectGig(s, plan.gigId));
  const { cancelSearch } = useActions();
  // Una propuesta que llega con la búsqueda abierta no reemplaza la pantalla: evita aceptar con un toque que iba a otro botón.
  const [opened, setOpened] = useState(plan.proposal?.id ?? null);

  useAnnounceStatus(planStatusLabel(plan));

  if (!gig) return <MissingPlan />;
  const inSearch = plan.status === 'searching' || plan.status === 'proposed' || plan.status === 'waiting';
  if (!inSearch) return <PlanDetail plan={plan} gig={gig} />;
  if (gig.status === 'cancelled') {
    return (
      <Screen
        header={<Header title="Tu búsqueda" />}
        footer={
          <Button
            label="Cerrar búsqueda" testID="close-search"
            onPress={() => {
              goBack();
              cancelSearch(plan.id);
            }}
          />
        }
      >
        <GigTop gig={gig} dimmed />
        <StatusText title="Se canceló la fecha">No vamos a proponerte más gente para esta fecha.</StatusText>
      </Screen>
    );
  }
  if (plan.proposal && (plan.status === 'waiting' || plan.proposal.id === opened)) return <ProposalView plan={plan} gig={gig} />;
  return <SearchingView plan={plan} gig={gig} onOpenProposal={() => setOpened(plan.proposal?.id ?? null)} />;
}

export function MissingPlan() {
  return (
    <Screen header={<Header title="Tu plan" />}>
      <EmptyState title="Este plan ya no está" message="Puede que lo hayas cerrado." action={{ label: 'Volver', onPress: goBack }} />
    </Screen>
  );
}
