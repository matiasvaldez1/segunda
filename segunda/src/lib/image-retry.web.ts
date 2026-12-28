import { useEffect, useState } from 'react';

/** Si una imagen no cargó, cambia `attempt` al volver la conexión. Va como `key` de la imagen. */
export function useImageRetry(): { attempt: number; onFailed: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!failed) return;
    const retry = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed]);
  return { attempt, onFailed: () => setFailed(true) };
}
