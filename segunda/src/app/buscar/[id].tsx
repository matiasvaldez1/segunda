import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Header, Screen } from '@/components';
import { PlanFlow } from '@/features/planes/plan-flow';
import { StartSearch } from '@/features/planes/start-search';
import { goBack } from '@/lib/navigation';
import { selectGig, selectPlanForGig, useStore } from '@/store';

export default function BuscarScreen() {
  const { id, mode } = useLocalSearchParams<'/buscar/[id]', { mode?: string }>();
  const gig = useStore((s) => selectGig(s, id));
  const plan = useStore((s) => selectPlanForGig(s, id));
  if (plan) return <PlanFlow key={plan.id} plan={plan} />;
  if (gig) return <StartSearch gig={gig} initialMode={mode === 'group' || mode === 'one' ? mode : null} />;
  return (
    <Screen header={<Header title="Buscar segunda" />}>
      <EmptyState title="Esta fecha ya no está" action={{ label: 'Volver', onPress: goBack }} />
    </Screen>
  );
}
