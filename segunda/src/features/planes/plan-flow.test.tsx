import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfirmProvider, ToastProvider } from '@/components';
import { StoreProvider, selectPlan, useStore } from '@/store';
import { NOW, search, setup } from '@/__tests__/helpers';
import { PlanFlow } from './plan-flow';

let mockFocused = true;
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useIsFocused: () => mockFocused,
}));

// El punto animado usa una API de Reanimated que el simulacro de Jest no trae.
jest.mock('./searching-view', () => ({ SearchingView: () => null, useRestartSearch: () => jest.fn() }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

function Current({ id }: { id: string }) {
  return <PlanFlow plan={useStore((s) => selectPlan(s, id))!} />;
}

async function open() {
  const store = await setup();
  const id = search(store);
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  announce.mockClear();
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <StoreProvider store={store}>
        <ToastProvider><ConfirmProvider><Current id={id} /></ConfirmProvider></ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>,
  );
  return { store, id, announce };
}

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => {
  mockFocused = true;
  jest.useRealTimers();
});

test('anuncia una vez cada cambio de estado de la búsqueda', async () => {
  const { store, id, announce } = await open();
  expect(announce).not.toHaveBeenCalled();
  await act(async () => void jest.advanceTimersByTime(4000));
  await act(async () => void store.actions.acceptProposal(id));
  await act(async () => void jest.advanceTimersByTime(12_000));
  expect(announce.mock.calls.flat()).toEqual(['Tenés una propuesta', 'Esperando respuestas', 'Plan confirmado']);
}, 20_000);

test('no anuncia si hay otra pantalla adelante', async () => {
  mockFocused = false;
  const { announce } = await open();
  await act(async () => void jest.advanceTimersByTime(4000));
  expect(announce).not.toHaveBeenCalled();
});
