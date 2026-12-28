import { useConfirm } from '@/components';
import type { Gig } from '@/data/types';
import { isSearching, plansSameNight, selectGig, useGetState } from '@/store';

/** Si ya hay un plan para esa noche, avisa y pregunta. Devuelve si hay que seguir. */
export function useSameNight() {
  const confirm = useConfirm();
  const getState = useGetState();
  return async (gig: Gig): Promise<boolean> => {
    const state = getState();
    const others = plansSameNight(state, gig);
    const plan = others.find((p) => !isSearching(p)) ?? others[0];
    if (!plan) return true;
    const name = selectGig(state, plan.gigId)!.name;
    return confirm({
      title: 'Ya tenés algo esa noche',
      message: isSearching(plan)
        ? `Estás buscando segunda para ${name}. Si seguís, podés terminar con dos planes la misma noche.`
        : `Tenés un plan para ${name}. Si seguís, podés terminar con dos planes la misma noche.`,
      confirmLabel: 'Buscar igual',
      cancelLabel: 'No buscar',
    });
  };
}
