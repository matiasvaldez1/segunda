import { Share } from 'react-native';

import type { Gig } from '@/data/types';
import { formatDateTime } from '@/lib/dates';

/** Sin cantidad de personas, alias ni nada que identifique al resto. */
export function planShareText(gig: Gig): string {
  const when = formatDateTime(gig.startsAt).toLowerCase();
  return `Voy a ${gig.name}, ${when}, en ${gig.venue.name} (${gig.venue.address}). Es una prueba de la app Segunda: la gente del plan es simulada.`;
}

export type ShareResult = 'shared' | 'cancelled' | 'copied' | 'manual';

export async function sharePlan(gig: Gig): Promise<ShareResult> {
  const message = planShareText(gig);
  if (process.env.EXPO_OS !== 'web') {
    try {
      const result = await Share.share({ message });
      return result.action === Share.dismissedAction ? 'cancelled' : 'shared';
    } catch {
      return 'manual';
    }
  }
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: message });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'manual';
  }
}
