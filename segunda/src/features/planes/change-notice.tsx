import { useToast } from '@/components';
import type { Gig } from '@/data/types';
import { formatDateTime } from '@/lib/dates';
import { needsReconfirm, useActions, type Plan } from '@/store';
import { Notice } from './parts';

/** inline: la confirmación va en el aviso porque el pie de la pantalla tiene otra acción. */
export function ChangeNotice({ plan, gig, inline = false }: { plan: Plan; gig: Gig; inline?: boolean }) {
  const { reconfirmPlan } = useActions();
  const toast = useToast();
  if (!needsReconfirm(plan, gig)) return null;
  return (
    <Notice
      icon="clock"
      title="Cambió el horario"
      message={`Antes: ${formatDateTime(plan.startsAt)}.\nAhora: ${formatDateTime(gig.startsAt)}.`}
      action={inline ? {
        label: 'Me sirve el nuevo horario',
        onPress: () => {
          reconfirmPlan(plan.id);
          toast('Listo, seguís con el nuevo horario.');
        },
      } : undefined}
    />
  );
}
