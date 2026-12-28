import type { AppState, Chat } from '@/store';

export const draftKey = (chat: Chat): string => `${chat.id}-${chat.createdAt}`;

/** Al recargar no se sabe quién seguía en cada grupo: cuentan todas las personas que pasaron por el plan. */
export const beforeReload = (state: AppState, blockedIds: string[]): AppState => ({
  ...state,
  blockedIds,
  plans: state.plans.map((plan) => ({ ...plan, memberIds: plan.pastPersonIds })),
});

/** Chats con alguien que se acaba de bloquear: lo escrito pudo estar dirigido a esa persona. */
export function chatsJustBlocked(before: AppState, after: AppState): Chat[] {
  const blocked = after.blockedIds.filter((id) => !before.blockedIds.includes(id));
  if (blocked.length === 0) return [];
  return before.chats.filter((chat) => {
    const members = before.plans.find((plan) => plan.id === chat.planId)?.memberIds ?? [];
    return blocked.some((id) => members.includes(id)
      || chat.messages.some((m) => typeof m.author !== 'string' && m.author.personId === id));
  });
}
