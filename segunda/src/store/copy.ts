import type { GigNotice } from '@/data/types';
import type { EndReason, Plan, PlanNotice, Refusal, ReportCategory } from './types';

const endLabels: Record<EndReason, string> = {
  cancelled: 'Búsqueda cancelada',
  left: 'Saliste del plan',
  blocked: 'Contacto cortado',
  dissolved: 'El plan no siguió',
  expired: 'No se armó a tiempo',
  done: 'Ya pasó',
};

export function planStatusLabel(plan: Plan): string {
  switch (plan.status) {
    case 'searching': return plan.stalled ? 'Sin gente por ahora' : 'Buscando segunda';
    case 'proposed': return 'Tenés una propuesta';
    case 'waiting': return 'Esperando respuestas';
    case 'confirmed': return 'Plan confirmado';
    case 'paused': return plan.pairAccepted ? 'Esperando a la otra persona' : 'Chat en pausa';
    case 'ended': return endLabels[plan.endReason ?? 'cancelled'];
  }
}

export const noticeLabels: Record<PlanNotice, string> = {
  'proposal-dissolved': 'El plan no se completó. Seguimos buscando.',
  'group-changed': 'El grupo cambió.',
  'pair-dissolved': 'No siguieron de a dos. Podés buscar de nuevo.',
};

export const gigNoticeLabels: Record<GigNotice, string> = {
  sold_out: 'Entradas agotadas',
  postponed: 'Postergada, sin día nuevo confirmado',
  rescheduled: 'Reprogramada',
};

export const refusalLabels: Record<Refusal, string> = {
  'needs-profile': 'Completá tu perfil para seguir.',
  offline: 'Sin conexión. Probá de nuevo en un rato.',
  error: 'No pudimos hacerlo. Probá de nuevo.',
  unavailable: 'Esta fecha ya no está disponible.',
};

export const reportCategories: { value: ReportCategory; label: string }[] = [
  { value: 'acoso', label: 'Acoso o insistencia' },
  { value: 'agresion', label: 'Agresión o discriminación' },
  { value: 'amenaza', label: 'Amenaza' },
  { value: 'sexual', label: 'Mensajes sexuales no deseados' },
  { value: 'estafa', label: 'Estafa o reventa' },
  { value: 'datos', label: 'Compartió datos personales' },
  { value: 'menor', label: 'Parece menor de edad' },
  { value: 'fecha-falsa', label: 'La fecha es falsa o cambió' },
  { value: 'otro', label: 'Otro motivo' },
];
