import type { Mode, ProfileForm, ProfileInput, SubmissionDraft } from '@/data/types';
import type { Connection } from './connection';
import * as engine from './engine';
import { CORRUPT_KEY, NewerVersionError, STORAGE_KEY, decode, load, serialize, type Seen, type Storage } from './persistence';
import type { AppState, NetworkCondition, OthersBehavior, ReportCategory, ReportTarget } from './types';

const SAVE_DELAY = 250;
const MAX_TIMEOUT = 2_147_000_000;
const MAX_TABS = 20;
const MAX_OWN = 500;

export type StoreOptions = { storage: Storage; connection?: Connection; now?: () => number };

export type Startup = 'loading' | 'failed' | 'recovered' | 'newer' | 'ready';

export function createStore({ storage, connection, now = Date.now }: StoreOptions) {
  let state = engine.initialState;
  let cut = connection?.isCut() ?? false;
  let hydrated = false;
  /** loading · failed: no se pudo leer · recovered: lo guardado estaba dañado · newer: lo guardó una versión más nueva · ready */
  let startup: Startup = 'loading';
  let destroyed = false;
  let eventTimer: ReturnType<typeof setTimeout> | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let writes: Promise<void> = Promise.resolve();
  let dirty = false;
  const listeners = new Set<() => void>();

  // Entre pestañas: cada una numera sus acciones, y lo guardado dice hasta cuál incluye de cada una.
  const { shared } = storage;
  const tab = `t${Math.random().toString(36).slice(2)}`;
  let own: { n: number; at: number; cut: boolean; step: (state: AppState) => AppState }[] = [];
  let count = 0;
  let seen: Seen = {};
  let known: string | null = null;

  const includes = (other: Seen, id: string) =>
    other[id] ?? (Object.keys(other).length >= MAX_TABS ? Number.POSITIVE_INFINITY : 0);

  /** Otra pestaña ya usa una versión más nueva: desde acá no se lee ni se escribe más. */
  const stopAtNewer = () => {
    hydrated = false;
    dirty = false;
    own = [];
    if (saveTimer) clearTimeout(saveTimer);
    if (eventTimer) clearTimeout(eventTimer);
    saveTimer = null;
    eventTimer = null;
    setStartup('newer');
  };

  /** Si otra pestaña guardó, parte de eso y repite encima las acciones propias que no llegó a incluir. */
  const sync = (text = shared?.read()) => {
    if (!hydrated || destroyed || !text || text === known) return;
    known = text;
    let external: ReturnType<typeof decode>;
    try {
      external = decode(text);
    } catch (error) {
      if (error instanceof NewerVersionError) stopAtNewer();
      return;
    }
    const theirs = external.seen;
    if (theirs && Object.entries(theirs).every(([id, n]) => n <= (seen[id] ?? 0))) {
      // Con las mismas acciones en otro orden puede quedar distinto: vale lo último guardado.
      const same = Object.entries(seen).every(([id, n]) => n <= includes(theirs, id));
      if (!same || text !== shared?.read()) return;
    }

    const missing = theirs ? own.filter((action) => action.n > includes(theirs, tab)) : [];
    let next = missing.reduce((s, action) => action.step(engine.advance(engine.withCut(s, action.cut), action.at)), external.state);
    if (!theirs || Object.entries(seen).some(([id, n]) => id !== tab && n > includes(theirs, id))) {
      next = engine.keepSafety(next, state, now());
    }
    seen = { ...theirs, ...(count > 0 ? { [tab]: count } : {}) };
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    // Aunque repetir no cambie nada, lo guardado tiene que decir que ya incluye estas acciones.
    const current = engine.withCut(next, cut);
    dirty = missing.length > 0 || next !== external.state || current.reports !== next.reports;
    state = engine.advance(current, now());
    schedule();
    listeners.forEach((listener) => listener());
    if (dirty) void write();
  };

  const write = () => {
    sync();
    if (startup === 'newer') return writes;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    if (!dirty) return writes;
    dirty = false;
    if (shared) {
      try {
        const text = serialize(state, seen);
        shared.write(text);
        known = text;
      } catch {
        dirty = true;
      }
      return writes;
    }
    const text = serialize(state);
    writes = writes.then(() => storage.setItem(STORAGE_KEY, text)).catch(() => {
      dirty = true;
    });
    return writes;
  };

  const schedule = () => {
    if (eventTimer) clearTimeout(eventTimer);
    eventTimer = null;
    const at = engine.nextEventAt(state);
    if (at === null || destroyed) return;
    eventTimer = setTimeout(() => set(engine.advance(state, now())), Math.min(Math.max(at - now(), 0), MAX_TIMEOUT));
  };

  const set = (next: AppState) => {
    if (next === state || destroyed || startup === 'newer') return;
    state = next;
    schedule();
    dirty = true;
    if (hydrated && !saveTimer) saveTimer = setTimeout(write, SAVE_DELAY);
    listeners.forEach((listener) => listener());
  };

  const setStartup = (next: Startup) => {
    startup = next;
    listeners.forEach((listener) => listener());
  };

  const run = <R>(step: (state: AppState, at: number) => { state: AppState; result: R }): R => {
    sync();
    const at = now();
    const { state: next, result } = step(state, at);
    if (shared && hydrated && next !== state) {
      count += 1;
      own = [...own.slice(1 - MAX_OWN), { n: count, at, cut, step: (s) => step(s, at).state }];
      const { [tab]: _, ...others } = seen;
      seen = Object.fromEntries([...Object.entries(others), [tab, count] as const].slice(-MAX_TABS));
    }
    set(next);
    return result;
  };

  const change = (step: (state: AppState, at: number) => AppState) =>
    run((s, at) => ({ state: step(s, at), result: undefined }));

  const actions = {
    saveProfile: (input: ProfileInput) => run((s) => engine.saveProfile(s, input)),
    saveSignup: (step: number, form: ProfileForm) =>
      change((s) => (s.profile ? s : { ...s, signup: { step, form } })),
    skipOnboarding: () => change((s) => engine.skipOnboarding(s)),

    toggleSaved: (gigId: string, saved?: boolean) => change((s) => engine.toggleSaved(s, gigId, saved)),

    startSearch: (gigId: string, mode: Mode) => run((s, at) => engine.startSearch(s, gigId, mode, at)),
    cancelSearch: (planId: string) => run((s, at) => engine.cancelSearch(s, planId, at)),
    acceptProposal: (planId: string) => run((s, at) => engine.acceptProposal(s, planId, at)),
    declineProposal: (planId: string, proposalId: string) => run((s, at) => engine.declineProposal(s, planId, proposalId, at)),
    dismissNotice: (planId: string) => change((s, at) => engine.dismissNotice(s, planId, at)),
    continueAsPair: (planId: string) => change((s, at) => engine.continueAsPair(s, planId, at)),
    leavePlan: (planId: string) => change((s, at) => engine.leavePlan(s, planId, at)),

    reconfirmPlan: (planId: string) => change((s, at) => engine.reconfirmPlan(s, planId, at)),

    acceptChatNotice: () => change((s) => (s.chatNoticeAccepted ? s : { ...s, chatNoticeAccepted: true })),
    sendMessage: (chatId: string, text: string, options: { confirmed?: boolean } = {}) =>
      run((s, at) => engine.sendMessage(s, chatId, text, at, options.confirmed)),
    retryMessage: (chatId: string, messageId: string) => run((s, at) => engine.retryMessage(s, chatId, messageId, at)),
    discardMessage: (chatId: string, messageId: string) => change((s) => engine.discardMessage(s, chatId, messageId)),
    markRead: (chatId: string) => change((s, at) => engine.markRead(s, chatId, at)),

    // Bloqueos y reportes no esperan la demora del guardado.
    blockPerson: (personId: string) => {
      change((s, at) => engine.blockPerson(s, personId, at));
      if (hydrated) void write();
    },
    unblockPerson: (personId: string) =>
      change((s) => (s.blockedIds.includes(personId) ? { ...s, blockedIds: s.blockedIds.filter((id) => id !== personId) } : s)),
    submitReport: (target: ReportTarget, category: ReportCategory, text = '') => {
      const id = run((s, at) => engine.submitReport(s, target, category, text, at));
      if (hydrated) void write();
      return id;
    },

    updateDraft: (patch: Partial<SubmissionDraft>) => change((s) => ({ ...s, draft: { ...s.draft, ...patch } })),
    clearDraft: () => change((s) => ({ ...s, draft: engine.emptyDraft })),
    submitGig: (options?: { confirmDistinct?: boolean }) => run((s, at) => engine.submitGig(s, at, options)),
    editSubmission: (gigId: string) => change((s) => engine.editSubmission(s, gigId)),
    withdrawGig: (gigId: string) => run((s) => engine.withdrawGig(s, gigId)),

    setNetwork: (network: NetworkCondition) => change((s) => engine.setNetwork(s, network, cut)),
    setOthers: (others: OthersBehavior) => change((s) => ({ ...s, others })),
    resolveSubmission: (gigId: string, status: 'approved' | 'rejected') =>
      change((s, at) => engine.resolveSubmission(s, gigId, status, at)),
    changeGig: (gigId: string, kind: 'rescheduled' | 'cancelled') => change((s, at) => engine.changeGig(s, gigId, kind, at)),
    simulateBadMessage: (planId: string) => change((s, at) => engine.simulateBadMessage(s, planId, at)),
    simulateMemberLeaves: (planId: string) => change((s, at) => engine.simulateMemberLeaves(s, planId, at)),
    reset: async () => {
      change(() => engine.withCut({ ...engine.initialState }, cut));
      await write();
      await storage.removeItem(CORRUPT_KEY).catch(() => undefined);
    },
  };

  /** Aplica vencimientos y la conexión del momento; llamar al volver a primer plano. */
  const tick = () => {
    cut = connection?.isCut() ?? false;
    if (!hydrated) return;
    sync();
    set(engine.advance(engine.withCut(state, cut), now()));
  };

  const unsubscribes = [shared?.subscribe(sync), connection?.subscribe(tick)];

  return {
    actions,
    getState: () => state,
    getStartup: () => startup,
    acknowledgeRecovery: () => setStartup('ready'),
    now,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async hydrate() {
      if (hydrated) return;
      if (startup !== 'loading') setStartup('loading');
      let loaded: Awaited<ReturnType<typeof load>>;
      try {
        loaded = await load(storage);
      } catch (error) {
        if (!destroyed && !hydrated) setStartup(error instanceof NewerVersionError ? 'newer' : 'failed');
        return;
      }
      if (destroyed || hydrated) return;
      seen = loaded.seen ?? {};
      state = loaded.state;
      hydrated = true;
      schedule();
      set(engine.advance(engine.withCut(state, cut), now()));
      setStartup(loaded.recovered ? 'recovered' : 'ready');
    },
    tick,
    /** `false` si quedó algo sin guardar. */
    flush: async () => {
      if (hydrated) await write();
      return !dirty;
    },
    destroy() {
      destroyed = true;
      unsubscribes.forEach((unsubscribe) => unsubscribe?.());
      if (eventTimer) clearTimeout(eventTimer);
      if (saveTimer) clearTimeout(saveTimer);
      listeners.clear();
    },
  };
}

export type Store = ReturnType<typeof createStore>;
export type Actions = Store['actions'];
