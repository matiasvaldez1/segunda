import { router } from 'expo-router';
import { useState } from 'react';

import { EmptyState, Header, Screen } from '@/components';
import { Submitted } from '@/features/sumar/submitted';
import { SumarForm } from '@/features/sumar/sumar-form';
import { routes } from '@/lib/routes';
import { useStore } from '@/store';

export default function SumarScreen() {
  const hasProfile = useStore((s) => s.profile !== null);
  const [sentId, setSentId] = useState<string | null>(null);

  if (sentId) return <Submitted gigId={sentId} />;
  if (hasProfile) return <SumarForm onSubmitted={setSentId} />;
  return (
    <Screen header={<Header title="Sumar fecha" />}>
      <EmptyState
        title="Primero, tu perfil"
        message="Para sumar una fecha necesitás un alias y un avatar."
        action={{ label: 'Crear perfil', onPress: () => router.replace(routes.onboarding(routes.sumar)) }}
      />
    </Screen>
  );
}
