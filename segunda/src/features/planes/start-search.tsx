import { router } from 'expo-router';
import { useState } from 'react';

import { Button, EmptyState, Header, Screen, Txt } from '@/components';
import type { Gig, Mode } from '@/data/types';
import { useRequireProfile } from '@/hooks/use-require-profile';
import { routes } from '@/lib/routes';
import { gigPhase, refusalLabels, selectCanSearch, useActions, useAppState, useNow } from '@/store';
import type { Refusal } from '@/store/types';
import { spacing } from '@/theme';
import { ModeOptions } from './mode-options';
import { GigTop } from './parts';
import { useSameNight } from './use-same-night';

export function StartSearch({ gig, initialMode = null }: { gig: Gig; initialMode?: Mode | null }) {
  const state = useAppState();
  const now = useNow();
  const { startSearch } = useActions();
  const requireProfile = useRequireProfile();
  const sameNight = useSameNight();
  const [picked, setPicked] = useState(initialMode);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const mode = picked ?? state.profile?.preferences.mode ?? 'group';

  if (!selectCanSearch(state, gig, now)) {
    const [title, message] = gig.status === 'pending'
      ? ['Todavía no está en la agenda', 'Vas a poder buscar segunda cuando se apruebe la fecha.']
      : gig.status === 'rejected'
        ? ['Esta fecha no se aprobó', 'Corregila para poder buscar segunda.']
        : gig.status === 'cancelled'
          ? ['Se canceló la fecha', undefined]
        : gigPhase(gig, now) === 'started'
          ? ['Esta fecha ya empezó', 'No se puede buscar segunda con el show en marcha.']
          : ['Esta fecha ya pasó', undefined];
    return (
      <Screen header={<Header title="Buscar segunda" />}>
        <GigTop gig={gig} dimmed />
        <EmptyState title={title!} message={message} action={{ label: 'Ver otras fechas', onPress: () => router.dismissTo(routes.fechas) }} />
      </Screen>
    );
  }

  const start = async () => {
    if (!requireProfile(routes.buscar(gig.id, picked ?? undefined))) return;
    if (!(await sameNight(gig))) return;
    const result = startSearch(gig.id, mode);
    setRefusal(result.ok ? null : result.reason);
  };

  return (
    <Screen
      header={<Header title="Buscar segunda" />}
      footer={
        <>
          {refusal ? <Txt variant="small" color="danger" accessibilityRole="alert">{refusalLabels[refusal]}</Txt> : null}
          <Button label="Buscar segunda" icon="arrow" onPress={() => void start()} testID="start-search" />
        </>
      }
    >
      <GigTop gig={gig} />
      <Txt variant="heading" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>¿Con quién querés ir?</Txt>
      <ModeOptions value={mode} onChange={setPicked} />
      <Txt variant="small" color="sub" style={{ marginTop: spacing.md }}>
        Te proponemos gente que va a esta fecha, según bandas, géneros y preferencias. Decidís vos antes de que se abra un chat.
      </Txt>
    </Screen>
  );
}
