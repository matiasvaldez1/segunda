import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NOW, confirmed, plan, setup } from '@/__tests__/helpers';
import { ToastProvider } from '@/components';
import { StoreProvider, selectChat, useAppState } from '@/store';
import { Composer } from './composer';
import { DraftCleaner } from './draft-cleaner';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

function Field({ chatId }: { chatId: string }) {
  return <Composer chat={selectChat(useAppState(), chatId)!} onSent={() => undefined} />;
}

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

test('bloquear a alguien del grupo vacía lo escrito; lo de después queda', async () => {
  const store = await setup();
  const { planId, chatId } = confirmed(store);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <StoreProvider store={store}>
        <ToastProvider><DraftCleaner /><Field chatId={chatId} /></ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>,
  );
  const field = () => screen.getByTestId('composer');
  await fireEvent.changeText(field(), 'sos una mierda');
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }));
  expect(screen.getByRole('button', { name: 'Enviar igual' })).toBeTruthy();

  await act(async () => store.actions.blockPerson(plan(store, planId).memberIds[0]!));
  expect(field().props.value).toBe('');
  expect(screen.queryByRole('button', { name: 'Enviar igual' })).toBeNull();

  await fireEvent.changeText(field(), 'Llego tipo ocho');
  await act(async () => store.actions.simulateMemberLeaves(planId));
  expect(field().props.value).toBe('Llego tipo ocho');
}, 20_000);
