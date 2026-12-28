import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, ConfirmProvider, EmptyState, ErrorState, Screen, ToastProvider } from '@/components';
import { KeyboardProvider } from '@/components/keyboard';
import { ProposalWatcher } from '@/components/proposal-watcher';
// El navegador ofrece instalar apenas carga: hay que estar escuchando desde el principio.
import '@/features/instalar/install';
import { DraftCleaner } from '@/features/chat/draft-cleaner';
import { updateIfOld, updateNow, useVersionWatch, type UpdateResult } from '@/lib/app-version';
import { pruneFlyers } from '@/lib/flyer-files';
import { StoreProvider, flushAppStore, useFlush, useGetState, useStartup } from '@/store';
import { colors, fonts, spacing } from '@/theme';

void SplashScreen.preventAutoHideAsync();
if (process.env.EXPO_OS !== 'web') void SystemUI.setBackgroundColorAsync(colors.paper);

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.green,
    background: colors.paper,
    card: colors.paper,
    text: colors.ink,
    border: colors.line,
    notification: colors.green,
  },
};

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const updateOrRetry = async () => {
    if (!(await updateIfOld(flushAppStore))) await retry();
  };
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.paper }}>
      <ErrorState title="Algo falló" message="Probá abrir de nuevo esta pantalla." onRetry={() => void updateOrRetry()} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.paper }}>
      <SafeAreaProvider style={{ backgroundColor: colors.paper }}>
        <KeyboardProvider>
          <StoreProvider>
            <ThemeProvider value={theme}>
              <ToastProvider>
                <ConfirmProvider>
                  <Navigation />
                </ConfirmProvider>
              </ToastProvider>
            </ThemeProvider>
          </StoreProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}

const newerMessages: Partial<Record<UpdateResult, string>> = {
  offline: 'No pudimos conectarnos. Fijate si tenés señal y probá de nuevo. No borramos nada.',
  current: 'Todavía no nos llega esa versión. Cerrá la app y volvé a abrirla en un rato. No borramos nada.',
  stuck: 'Todavía no nos llega esa versión. Cerrá la app y volvé a abrirla en un rato. No borramos nada.',
};

/** Lo guardado es de una versión más nueva que la que está corriendo: no se toca. */
function NewerData() {
  const flush = useFlush();
  const [updating, setUpdating] = useState(false);
  const [result, setResult] = useState<UpdateResult | null>(null);
  const update = async () => {
    setUpdating(true);
    const next = await updateNow(flush, result === 'stuck');
    if (next === 'reloading') return;
    setResult(next);
    setUpdating(false);
  };
  return (
    <Screen footer={<Button label="Actualizar" loading={updating} onPress={() => void update()} />}>
      <EmptyState
        title="Necesitás la versión nueva"
        message={(result && newerMessages[result]) ?? 'Tus datos se guardaron con una versión más nueva de la app. No borramos nada: actualizá para seguir.'}
      />
    </Screen>
  );
}

function Navigation() {
  const { status, retry, acknowledge } = useStartup();
  const getState = useGetState();
  const reduced = useReducedMotion();
  useVersionWatch();
  const [loaded, fontError] = useFonts({
    [fonts.regular]: require('@/assets/fonts/DMSans-Regular.ttf'),
    [fonts.medium]: require('@/assets/fonts/DMSans-Medium.ttf'),
    [fonts.semibold]: require('@/assets/fonts/DMSans-SemiBold.ttf'),
    [fonts.bold]: require('@/assets/fonts/DMSans-Bold.ttf'),
  });
  const ready = status !== 'loading' && (loaded || fontError !== null);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (status !== 'ready') return;
    const { draft, ownGigs } = getState();
    pruneFlyers([draft.imageUri, ...ownGigs.map((g) => (g.image?.kind === 'uri' ? g.image.uri : null))]);
  }, [getState, status]);

  if (!ready) return null;
  if (status === 'failed') {
    return (
      <Screen>
        <ErrorState title="No pudimos leer tus datos" message="No borramos nada. Probá de nuevo." onRetry={retry} />
      </Screen>
    );
  }
  if (status === 'newer') return <NewerData />;
  if (status === 'recovered') {
    return (
      <Screen footer={<Button label="Entendido" onPress={acknowledge} />}>
        <EmptyState
          title="Tus datos guardados estaban dañados"
          message="No se pudieron leer, así que empezás de cero. Tu perfil, tus planes, tus reportes y la lista de personas bloqueadas ya no están. Si habías bloqueado a alguien, vas a tener que hacerlo de nuevo."
        />
      </Screen>
    );
  }
  return (
    <>
      <DraftCleaner />
      <ProposalWatcher />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          animation: reduced ? 'none' : 'default',
        }}
      />
    </>
  );
}
