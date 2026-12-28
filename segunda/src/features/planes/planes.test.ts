import { agendaGigs } from '@/data/gigs';
import { people } from '@/data/people';
import type { Profile } from '@/data/types';
import { NOW, confirmed, gigId, plan, profile, search, setup } from '@/__tests__/helpers';
import { selectGig, needsReconfirm } from '@/store';
import type { Store } from '@/store/store';
import { affinityFacts, joinEs } from './affinity';
import { nextStep } from './next-step';
import { planShareText } from './share-plan';

const me: Profile = { ...profile, adult: true };
const gig = agendaGigs.find((g) => g.id.startsWith('fin-del-mundo'))!;
const nube = people.find((p) => p.id === 'p-nube')!;
const surco = people.find((p) => p.id === 'p-surco')!;

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

const step = (store: Store, id: string, unread = 0) => nextStep(plan(store, id), selectGig(store.getState(), gigId())!, unread);

test('las coincidencias son datos concretos', () => {
  expect(affinityFacts(nube, me, gig)).toEqual([
    'En común: Fin del Mundo, shoegaze e indie',
    'También escucha Slowdive',
    'Prefiere llegar un rato antes, como vos',
  ]);
  expect(affinityFacts(nube, null, gig)[0]).toBe('Escucha Fin del Mundo, que toca en esta fecha');
  expect(affinityFacts(surco, { ...me, genres: ['punk'] }, gig)[0]).toBe('Escucha Can y Stereolab');
});

test('une listas en castellano', () => {
  expect(joinEs(['rock', 'indie'])).toBe('rock e indie');
  expect(joinEs(['punk', 'hip hop'])).toBe('punk y hip hop');
  expect(joinEs(['folk'])).toBe('folk');
  expect(joinEs([])).toBe('');
});

test('lo que se comparte no incluye alias ni cantidad de personas', () => {
  const text = planShareText(gig);
  expect(text).toContain(gig.venue.name);
  expect(text).toContain('simulada');
  for (const person of people) expect(text).not.toContain(person.alias);
  expect(text).not.toMatch(/\d+ personas/);
});

test('cada estado tiene una sola acción', async () => {
  const store = await setup();
  const id = search(store);
  expect(step(store, id).action).toBe('Ver búsqueda');
  jest.advanceTimersByTime(4000);
  expect(step(store, id).action).toBe('Ver propuesta');
  store.actions.acceptProposal(id);
  expect(step(store, id).status).toBe('Esperando respuestas');
  jest.advanceTimersByTime(12_000);
  expect(step(store, id, 2)).toEqual({ status: '2 mensajes nuevos', action: 'Abrir chat' });
  while (plan(store, id).status === 'confirmed') store.actions.simulateMemberLeaves(id);
  expect(step(store, id).action).toBe('Decidir si seguís');
});

test('un cambio de horario pide confirmar de nuevo y una cancelación lo reemplaza', async () => {
  const store = await setup();
  const { planId } = confirmed(store);
  store.actions.changeGig(gigId(), 'rescheduled');
  expect(step(store, planId).action).toBe('Confirmar si seguís');
  store.actions.reconfirmPlan(planId);
  expect(step(store, planId, 0).action).toBe('Abrir chat');
  store.actions.changeGig(gigId(), 'rescheduled');
  store.actions.changeGig(gigId(), 'cancelled');
  expect(step(store, planId).status).toBe('Se canceló la fecha');
  store.actions.leavePlan(planId);
  expect(needsReconfirm(plan(store, planId), selectGig(store.getState(), gigId())!)).toBe(false);
});
