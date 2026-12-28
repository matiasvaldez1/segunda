import { type Href } from 'expo-router';
import { useCallback } from 'react';

import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useAppState } from '@/store';

/** Devuelve true si hay perfil. Si no, abre el alta y al terminar sigue en `next`. */
export function useRequireProfile() {
  const { profile } = useAppState();
  return useCallback(
    (next?: Href) => {
      if (profile) return true;
      openRoute(routes.onboarding(next));
      return false;
    },
    [profile],
  );
}
