import { useConfirm } from '@/components';
import type { Gig } from '@/data/types';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useActions, useGetState } from '@/store';
import { hasContent } from './draft';

/** Abre una fecha propia sin aprobar para corregirla. Si hay otro borrador, pregunta antes de reemplazarlo. */
export function useCorrectGig() {
  const { editSubmission } = useActions();
  const getState = useGetState();
  const confirm = useConfirm();
  return async (gig: Gig) => {
    const { draft } = getState();
    if (hasContent(draft) && draft.replacesId !== gig.id) {
      const name = draft.name.trim();
      const accepted = await confirm({
        title: '¿Reemplazar tu borrador?',
        message: `Tenés ${name ? `“${name}”` : 'otra fecha'} sin enviar. Si corregís ${gig.name}, ese borrador se pierde.`,
        confirmLabel: 'Reemplazar y corregir',
        cancelLabel: 'Conservar borrador',
        destructive: true,
      });
      if (!accepted) return;
    }
    editSubmission(gig.id);
    openRoute(routes.sumar);
  };
}
