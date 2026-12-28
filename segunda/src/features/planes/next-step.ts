import type { Gig } from '@/data/types';
import { needsReconfirm, planStatusLabel, type Plan } from '@/store';

export type NextStep = { status: string; action: string };

/** Una sola acción por plan, la que lo hace avanzar. */
export function nextStep(plan: Plan, gig: Gig, unread = 0): NextStep {
  if (gig.status === 'cancelled') {
    return { status: 'Se canceló la fecha', action: plan.status === 'ended' ? 'Ver plan' : 'Revisar y cerrar' };
  }
  if (needsReconfirm(plan, gig)) return { status: 'Cambió el horario', action: 'Confirmar si seguís' };
  switch (plan.status) {
    case 'searching':
      return plan.stalled
        ? { status: planStatusLabel(plan), action: 'Ver opciones' }
        : { status: planStatusLabel(plan), action: 'Ver búsqueda' };
    case 'proposed': return { status: planStatusLabel(plan), action: 'Ver propuesta' };
    case 'waiting': return { status: planStatusLabel(plan), action: 'Ver detalle' };
    case 'confirmed':
      return {
        status: unread > 0 ? (unread === 1 ? '1 mensaje nuevo' : `${unread} mensajes nuevos`) : planStatusLabel(plan),
        action: 'Abrir chat',
      };
    case 'paused':
      return plan.pairAccepted
        ? { status: planStatusLabel(plan), action: 'Ver plan' }
        : { status: 'Quedaron dos', action: 'Decidir si seguís' };
    case 'ended': return { status: planStatusLabel(plan), action: 'Ver plan' };
  }
}
