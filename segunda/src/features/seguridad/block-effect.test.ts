import { NOW, gigId, plan, profile, search, setup } from '@/__tests__/helpers';
import { agendaGigs } from '@/data/gigs';
import { blockEffects } from './block-effect';

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

test('avisa qué otros planes cambian al bloquear', async () => {
  const store = await setup();
  store.actions.saveProfile({ ...profile, preferences: { ...profile.preferences, mode: 'one' } });
  const confirmPlan = (gig: string) => {
    const id = search(store, 'one', gig);
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(6000);
      const proposal = plan(store, id).proposal!;
      if (proposal.personIds[0] === 'p-nube') break;
      store.actions.declineProposal(id, proposal.id);
    }
    store.actions.acceptProposal(id);
    jest.advanceTimersByTime(3000);
    return id;
  };
  const first = confirmPlan(gigId());
  const second = confirmPlan(agendaGigs.find((g) => g.name === 'Wild Nothing')!.id);
  expect(plan(store, first).memberIds).toEqual(plan(store, second).memberIds);
  expect(blockEffects(store.getState(), plan(store, second), 'p-nube')).toEqual([
    'El plan termina y el chat se cierra.', 'También termina tu plan para Fin del Mundo.',
  ]);
  expect(blockEffects(store.getState(), null, 'p-tinta')).toEqual([]);
});
