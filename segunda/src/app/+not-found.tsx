import { router } from 'expo-router';

import { EmptyState, Header, Screen } from '@/components';
import { routes } from '@/lib/routes';

export default function NotFound() {
  return (
    <Screen header={<Header />}>
      <EmptyState title="Esta pantalla no existe" action={{ label: 'Ir a Fechas', onPress: () => router.replace(routes.fechas) }} />
    </Screen>
  );
}
