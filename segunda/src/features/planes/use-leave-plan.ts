import { useConfirm, useToast } from '@/components';
import type { Gig } from '@/data/types';
import { isActive, useActions, type Plan } from '@/store';

/** Pide confirmar y sale. Al resto nunca se le dice quién ni por qué. */
export function useLeavePlan(plan: Plan, gig: Gig) {
  const { leavePlan } = useActions();
  const confirm = useConfirm();
  const toast = useToast();
  return async () => {
    const [title, confirmLabel, done] = !isActive(plan)
      ? ['¿Salir del chat?', 'Salir del chat', 'Saliste del chat.']
      : gig.status === 'cancelled'
        ? ['¿Cerrar el plan?', 'Cerrar plan', 'Cerraste el plan.']
        : ['¿Salir del plan?', 'Salir del plan', 'Saliste del plan.'];
    const accepted = await confirm({
      title: title!,
      message: plan.memberIds.length > 1
        ? 'Perdés el acceso al chat y no podés volver a este grupo. Al resto solo le decimos que el grupo cambió.'
        : 'Se cierra el chat para los dos y no vas a poder leerlo. No decimos el motivo.',
      confirmLabel: confirmLabel!,
      destructive: true,
    });
    if (!accepted) return;
    leavePlan(plan.id);
    toast(done!);
  };
}
