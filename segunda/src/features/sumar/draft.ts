import type { SubmissionDraft } from '@/data/types';

export function hasContent(draft: SubmissionDraft): boolean {
  return Boolean(
    draft.imageUri || draft.cover || draft.name.trim() || draft.venue || draft.startsAt || draft.replacesId ||
    draft.lineup.trim() || draft.ticketUrl.trim(),
  );
}
