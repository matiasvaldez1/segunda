import { useEffect, useRef } from 'react';

import { useAppState, type AppState } from '@/store';
import { beforeReload, chatsJustBlocked, draftKey } from './draft-key';
import { keepBlocked, keepDraft, pruneDrafts, readBlocked } from './drafts';

/** Va en la raíz: se puede bloquear desde otra pantalla o desde otra pestaña. */
export function DraftCleaner() {
  const state = useAppState();
  const before = useRef<AppState | null>(null);
  useEffect(() => {
    const previous = before.current ?? beforeReload(state, readBlocked() ?? state.blockedIds);
    for (const chat of chatsJustBlocked(previous, state)) keepDraft(draftKey(chat), '');
    before.current = state;
    keepBlocked(state.blockedIds);
    pruneDrafts(state);
  }, [state]);
  return null;
}
