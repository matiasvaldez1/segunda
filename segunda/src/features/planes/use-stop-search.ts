import { useConfirm, useToast } from '@/components';
import { goBack } from '@/lib/navigation';
import { isSearching, selectPlan, useActions, useGetState } from '@/store';
import type { Plan } from '@/store/types';

/** Cancelar y retirar la respuesta piden confirmar, y el plan puede confirmarse con esa hoja abierta. */
export function useStopSearch(plan: Plan) {
  const { cancelSearch, declineProposal, leavePlan } = useActions();
  const getState = useGetState();
  const confirm = useConfirm();
  const toast = useToast();
  const status = () => selectPlan(getState(), plan.id)?.status ?? 'ended';

  const offerLeave = async () => {
    const accepted = await confirm({
      title: 'El plan ya se confirmó',
      message: 'Aceptaron todos mientras decidías y se abrió el chat. Si no querés ir, podés salir ahora. No decimos el motivo.',
      confirmLabel: 'Salir del plan',
      cancelLabel: 'Seguir en el plan',
      destructive: true,
    });
    if (!accepted) return;
    leavePlan(plan.id);
    toast('Saliste del plan.');
  };

  const cancel = async () => {
    const accepted = await confirm({
      title: '¿Cancelar la búsqueda?',
      message: 'Dejamos de buscar para esta fecha. Podés empezar de nuevo cuando quieras.',
      confirmLabel: 'Cancelar búsqueda',
      cancelLabel: 'Seguir buscando',
      destructive: true,
    });
    if (!accepted) return;
    const current = selectPlan(getState(), plan.id);
    if (current && isSearching(current)) {
      goBack();
      if (cancelSearch(plan.id)) toast('Cancelaste la búsqueda.');
    } else if (status() === 'ended') toast('La búsqueda ya había terminado.');
    else await offerLeave();
  };

  const withdraw = async () => {
    const proposalId = plan.proposal?.id;
    const accepted = await confirm({
      title: '¿Retirar tu respuesta?',
      message: 'No decimos quién se bajó. Seguimos buscando con otras personas.',
      confirmLabel: 'Retirar respuesta',
      cancelLabel: 'Seguir esperando',
      destructive: true,
    });
    if (!accepted || !proposalId || declineProposal(plan.id, proposalId)) return;
    if (status() === 'confirmed' || status() === 'paused') await offerLeave();
    else toast('Esa propuesta ya no seguía.');
  };

  return { cancel, withdraw };
}
