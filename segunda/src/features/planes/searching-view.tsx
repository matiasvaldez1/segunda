import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Button, Header, ListRow, Screen, TextButton, useToast } from '@/components';
import { routes } from '@/lib/routes';
import { noticeLabels, refusalLabels, useActions, useAppState } from '@/store';
import type { Gig } from '@/data/types';
import type { Plan } from '@/store/types';
import { colors, spacing } from '@/theme';
import { ChangeNotice } from './change-notice';
import { GigTop, Notice, SimulatedNote, StatusText } from './parts';
import { useStopSearch } from './use-stop-search';

function Pulse() {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.3, { duration: 1100, reduceMotion: ReduceMotion.System }), -1, true, undefined, ReduceMotion.System));
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View aria-hidden style={[{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green }, style]} />;
}

export function useRestartSearch(plan: Plan) {
  const { network } = useAppState();
  const { cancelSearch, leavePlan, startSearch } = useActions();
  const toast = useToast();
  return (mode: Plan['mode']) => {
    if (network === 'offline' || network === 'error') {
      toast(refusalLabels[network]);
      return;
    }
    if (plan.status === 'searching') cancelSearch(plan.id);
    else leavePlan(plan.id);
    const result = startSearch(plan.gigId, mode);
    if (result.ok) router.replace(routes.buscar(plan.gigId));
    else toast(refusalLabels[result.reason]);
  };
}

export function SearchingView({ plan, gig, onOpenProposal }: { plan: Plan; gig: Gig; onOpenProposal: () => void }) {
  const { network } = useAppState();
  const { dismissNotice } = useActions();
  const { cancel } = useStopSearch(plan);
  const restart = useRestartSearch(plan);
  const arrived = plan.status === 'proposed';
  const waitingNetwork = network === 'offline' || network === 'error';
  const other = plan.mode === 'group' ? 'one' : 'group';

  const copy = arrived
    ? { title: 'Tenés una propuesta', text: 'Mirá con quién irías y decidí. Si pasás, no le avisamos a nadie.' }
    : plan.stalled
      ? { title: 'No hay más gente por ahora', text: 'No quedan personas para proponerte en esta fecha. Si empezás de nuevo, puede aparecer gente que ya viste.' }
      : waitingNetwork
        ? { title: 'Búsqueda en espera', text: 'Seguimos cuando vuelva la conexión.' }
        : { title: 'Buscando segunda', text: 'Podés salir de acá, la búsqueda sigue. Cuando haya una propuesta la vas a ver en Mis planes.' };

  const browse = () => router.dismissTo(routes.fechas);

  return (
    <Screen
      testID="searching"
      header={<Header title="Tu búsqueda" />}
      footer={
        <>
          {arrived ? (
            <Button label="Ver propuesta" icon="arrow" onPress={onOpenProposal} testID="open-proposal" />
          ) : plan.stalled ? (
            <>
              <Button label="Empezar de nuevo" onPress={() => restart(plan.mode)} testID="restart" />
              <Button
                label={other === 'one' ? 'Buscar una sola persona' : 'Buscar un grupo'} variant="secondary"
                onPress={() => restart(other)} testID="switch-mode"
              />
            </>
          ) : (
            <Button label="Seguir mirando fechas" variant="secondary" onPress={browse} testID="keep-browsing" />
          )}
          <View style={{ alignItems: 'center' }}>
            <TextButton label="Cancelar búsqueda" color="sub" onPress={() => void cancel()} testID="cancel-search" />
          </View>
        </>
      }
    >
      <GigTop gig={gig} />
      <ChangeNotice plan={plan} gig={gig} inline />
      {plan.notice ? (
        <Notice title={noticeLabels[plan.notice]} action={{ label: 'Entendido', onPress: () => dismissNotice(plan.id) }} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}><StatusText title={copy.title}>{copy.text}</StatusText></View>
        {!arrived && !plan.stalled && !waitingNetwork ? <View style={{ paddingTop: spacing.lg + 10 }}><Pulse /></View> : null}
      </View>
      <SimulatedNote text="Prueba: la búsqueda y las personas son simuladas." />
      <ListRow
        icon={plan.mode === 'group' ? 'group' : 'user'}
        title={plan.mode === 'group' ? 'En grupo' : 'Con una persona'}
        subtitle={plan.mode === 'group' ? 'De 3 a 6 personas, contándote.' : 'Coordinan entre los dos.'}
      />
      <ListRow icon="shield" title="Tu búsqueda es privada" subtitle="Tu alias solo aparece en una propuesta." />
    </Screen>
  );
}
