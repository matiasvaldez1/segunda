import { useLocalSearchParams } from 'expo-router';

import { MissingPlan, PlanFlow } from '@/features/planes/plan-flow';
import { selectPlan, useStore } from '@/store';

export default function PropuestaScreen() {
  const { id } = useLocalSearchParams<'/propuesta/[id]'>();
  const plan = useStore((s) => selectPlan(s, id));
  return plan ? <PlanFlow key={plan.id} plan={plan} /> : <MissingPlan />;
}
