
import { useConfirm } from '@/components';
import type { Person } from '@/data/types';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useActions, useAppState, useGetState, type Plan } from '@/store';
import { blockEffects } from './block-effect';

/** Bloquear es inmediato. Reportar se ofrece después, como paso aparte. */
export function useBlock(plan: Plan | null) {
  const state = useAppState();
  const confirm = useConfirm();
  const { blockPerson } = useActions();
  const getState = useGetState();
  return async (person: Person, { offerReport = true } = {}) => {
    const accepted = await confirm({
      title: `¿Bloquear a ${person.alias}?`,
      message: ['No van a poder escribirse ni volver a cruzarse. No le avisamos.', ...blockEffects(state, plan, person.id)].join(' '),
      confirmLabel: 'Bloquear',
      destructive: true,
    });
    // Sin perfil: se empezó de cero en otra pestaña con la pregunta abierta.
    if (!accepted || !getState().profile) return;
    blockPerson(person.id);
    if (!offerReport) return;
    const report = await confirm({
      title: `Bloqueaste a ${person.alias}`,
      message: 'Bloquear no reporta. Si pasó algo, podés contarlo ahora o más tarde.',
      confirmLabel: 'Reportar',
      cancelLabel: 'Ahora no',
    });
    if (report) {
      openRoute(routes.reportar({ kind: 'person', personId: person.id, ...(plan ? { planId: plan.id } : {}) }));
    }
  };
}
