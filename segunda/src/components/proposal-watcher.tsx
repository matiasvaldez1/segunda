import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { selectPendingProposals, useStore } from '@/store';
import { useToast } from './toast';

/** Avisa que llegó una propuesta cuando el usuario está en otra pantalla. */
export function ProposalWatcher() {
  const proposals = useStore(selectPendingProposals);
  const pathname = usePathname();
  const toast = useToast();
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const ids = proposals.map((p) => p.proposal!.id);
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const plan = proposals.find((p) => !seen.current!.has(p.proposal!.id));
    ids.forEach((id) => seen.current!.add(id));
    const elsewhere = pathname !== `/plan/${plan?.id}` && !/^\/(?:buscar|propuesta|planes|onboarding|reportar)/.test(pathname);
    if (plan && elsewhere) {
      toast('Tenés una propuesta.', { label: 'Ver', onPress: () => openRoute(routes.propuesta(plan.id)) });
    }
  }, [proposals, pathname, toast]);

  return null;
}
