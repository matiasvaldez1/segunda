import { usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';

import { useConfirm } from '@/components';
import { useUnsaved } from '@/lib/unsaved';

/** Pregunta antes de salir de la pantalla con algo sin guardar. En web, también antes de recargar o cerrar. */
export function useConfirmDiscard(dirty: boolean, title: string) {
  const confirm = useConfirm();
  const [leaving, setLeaving] = useState(false);
  const blocked = dirty && !leaving;

  useUnsaved(blocked);

  usePreventRemove(blocked, ({ repeat }) => {
    void confirm({ title, confirmLabel: 'Descartar', cancelLabel: 'Seguir editando', destructive: true })
      .then((accepted) => {
        if (!accepted) return;
        setLeaving(true);
        repeat();
      });
  });

  useEffect(() => {
    if (process.env.EXPO_OS !== 'web' || !blocked) return;
    const ask = (event: Event) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [blocked]);
}
