import { hasOpenChat, isActive, selectGig, type AppState, type Plan } from '@/store';

function effectOn(state: AppState, plan: Plan, personId: string): string | null {
  if (plan.proposal?.personIds.includes(personId)) {
    return 'Esta propuesta se descarta y seguimos buscando con otras personas.';
  }
  if (!plan.memberIds.includes(personId) || (!isActive(plan) && !hasOpenChat(state, plan))) return null;
  if (plan.memberIds.length === 1) return isActive(plan) ? 'El plan termina y el chat se cierra.' : 'El chat se cierra.';
  if (plan.memberIds.length > 2) return 'Deja de estar en tu grupo.';
  return isActive(plan) ? 'El grupo queda de a dos y el chat se pausa.' : 'El chat se cierra.';
}

function effectElsewhere(state: AppState, plan: Plan, personId: string): string | null {
  if (!effectOn(state, plan, personId)) return null;
  const gig = selectGig(state, plan.gigId)?.name ?? 'otra fecha';
  if (plan.proposal) return `se descarta la propuesta para ${gig}`;
  if (plan.memberIds.length > 2) return `deja de estar en tu grupo para ${gig}`;
  if (!isActive(plan)) return `se cierra el chat de ${gig}`;
  return plan.memberIds.length === 1 ? `termina tu plan para ${gig}` : `se pausa el chat de ${gig}`;
}

/** Qué cambia al bloquear, en el plan que se está mirando y en los demás. */
export function blockEffects(state: AppState, current: Plan | null, personId: string): string[] {
  const here = current && effectOn(state, current, personId);
  const elsewhere = state.plans
    .filter((plan) => plan.id !== current?.id)
    .flatMap((plan) => effectElsewhere(state, plan, personId) ?? []);
  return [...(here ? [here] : []), ...elsewhere.map((text) => `También ${text}.`)];
}
