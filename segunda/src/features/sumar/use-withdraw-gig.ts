import { useConfirm, useToast } from '@/components';
import type { Gig } from '@/data/types';
import { goBack } from '@/lib/navigation';
import { useActions } from '@/store';

/** Borra una fecha pendiente, con confirmación, y vuelve. */
export function useWithdrawGig() {
  const { withdrawGig } = useActions();
  const confirm = useConfirm();
  const toast = useToast();
  return async (gig: Gig) => {
    const accepted = await confirm({
      title: '¿Borrar esta fecha?',
      message: `Se borra ${gig.name} y no se puede recuperar.`,
      confirmLabel: 'Borrar fecha',
      cancelLabel: 'Conservar',
      destructive: true,
    });
    if (!accepted) return;
    if (!withdrawGig(gig.id)) {
      toast('Esta fecha ya no estaba pendiente.');
      return;
    }
    goBack();
    toast('Borraste la fecha.');
  };
}
