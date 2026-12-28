import type { Href } from 'expo-router';

import type { Mode } from '@/data/types';
import type { ReportTarget } from '@/store/types';

export type OnboardingParams = { next?: string };
export type ReportParams = { [K in keyof ReportTarget]: string };

const toPath = (href: Href): string => {
  if (typeof href === 'string') return href;
  const params = (href.params ?? {}) as Record<string, string>;
  const path = href.pathname.replace(/\[(\w+)\]/g, (_, key: string) => encodeURIComponent(params[key] ?? ''));
  const query = Object.entries(params)
    .filter(([key, value]) => value && !href.pathname.includes(`[${key}]`))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`);
  return query.length > 0 ? `${path}?${query.join('&')}` : path;
};

export const routes = {
  fechas: '/' as const,
  planes: '/planes' as const,
  chats: '/chats' as const,
  perfil: '/perfil' as const,
  fecha: (gigId: string) => ({ pathname: '/fecha/[id]', params: { id: gigId } }) as const,
  sumar: '/sumar' as const,
  sumarLugar: '/sumar/lugar' as const,
  /** `nombre` trae lo que se buscó en la lista */
  sumarMapa: (nombre = '') => ({ pathname: '/sumar/mapa', params: nombre ? { nombre } : {} }) as const,
  /** `mode` conserva lo elegido en la fecha cuando antes hay que crear el perfil */
  buscar: (gigId: string, mode?: Mode) =>
    ({ pathname: '/buscar/[id]', params: { id: gigId, ...(mode ? { mode } : {}) } }) as const,
  propuesta: (planId: string) => ({ pathname: '/propuesta/[id]', params: { id: planId } }) as const,
  plan: (planId: string) => ({ pathname: '/plan/[id]', params: { id: planId } }) as const,
  chat: (chatId: string) => ({ pathname: '/chat/[id]', params: { id: chatId } }) as const,
  reportar: (target: ReportTarget) => ({ pathname: '/reportar', params: target }) as const,
  onboarding: (next?: Href) =>
    ({ pathname: '/onboarding', params: next ? { next: toPath(next) } : {} }) as const,
  perfilEditar: '/perfil/editar' as const,
  seguridad: '/seguridad' as const,
  prueba: '/prueba' as const,
};

/** Solo acepta rutas internas. */
export function nextHref(next: string | undefined): Href {
  return (next && /^\/(?!\/)/.test(next) ? next : '/') as Href;
}

const kinds: ReportTarget['kind'][] = ['person', 'message', 'plan', 'gig'];

export function parseReportTarget(params: Partial<Record<keyof ReportTarget, string>>): ReportTarget | null {
  const kind = kinds.find((k) => k === params.kind);
  if (!kind || !params[`${kind}Id`]) return null;
  const { personId, messageId, chatId, planId, gigId } = params;
  return { kind, personId, messageId, chatId, planId, gigId };
}
