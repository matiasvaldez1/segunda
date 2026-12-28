import type { ProfileInput, SubmissionDraft } from '@/data/types';
import { venues } from '@/data/venues';
import { DAY, instant } from '@/lib/dates';
import { agendaGigs } from '@/data/gigs';
import type { Connection } from '@/store/connection';
import type { Storage } from '@/store/persistence';
import { createStore, type Store } from '@/store/store';

export const NOW = instant('2026-12-28', '10:00');

export const profile: ProfileInput = {
  adult: true,
  alias: 'vinilo rayado',
  avatarId: 'vinilo',
  ageRange: '25-34',
  bands: ['Fin del Mundo'],
  genres: ['indie', 'shoegaze'],
  frequency: 'mensual',
  preferences: { mode: 'group', similarAge: false, arrival: 'antes' },
};

export function memoryStorage(initial: Record<string, string> = {}): Storage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (key) => data[key] ?? null,
    setItem: async (key, value) => void (data[key] = value),
    removeItem: async (key) => void delete data[key],
  };
}

/** Un teléfono al que se le puede cortar internet con `cut`. */
export function phone(offline = false): Connection & { cut: (offline: boolean) => void } {
  const listeners = new Set<() => void>();
  return {
    isCut: () => offline,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    cut(next) {
      offline = next;
      listeners.forEach((listener) => listener());
    },
  };
}

export async function setup(options: { withProfile?: boolean; storage?: Storage; connection?: Connection } = {}): Promise<Store> {
  const store = createStore({ storage: options.storage ?? memoryStorage(), connection: options.connection });
  await store.hydrate();
  if (options.withProfile !== false) store.actions.saveProfile(profile);
  return store;
}

export const gigId = () => agendaGigs.find((g) => g.id.startsWith('fin-del-mundo'))!.id;

export function search(store: Store, mode: 'one' | 'group' = 'group', id = gigId()): string {
  const result = store.actions.startSearch(id, mode);
  if (!result.ok) throw new Error(result.reason);
  return result.planId;
}

export const plan = (store: Store, id: string) => store.getState().plans.find((p) => p.id === id)!;

export function confirmed(store: Store, mode: 'one' | 'group' = 'group'): { planId: string; chatId: string } {
  const planId = search(store, mode);
  jest.advanceTimersByTime(4000);
  store.actions.acceptProposal(planId);
  jest.advanceTimersByTime(12_000);
  store.actions.acceptChatNotice();
  return { planId, chatId: plan(store, planId).chatId! };
}

export function draft(patch: Partial<SubmissionDraft> = {}): SubmissionDraft {
  return {
    imageUri: 'data:image/jpeg;base64,AA',
    imageRatio: null,
    cover: null,
    name: 'Humedad Relativa',
    venue: venues.find((v) => v.id === 'c-art-media')!,
    startsAt: NOW + 3 * DAY,
    lineup: '',
    ticketUrl: '',
    replacesId: null,
    ...patch,
  };
}
