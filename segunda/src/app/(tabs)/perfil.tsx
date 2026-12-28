import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Avatar, Divider, EmptyState, Header, ListRow, Screen, TextButton, Txt } from '@/components';
import { ageLabel, arrivals, frequencies, genres, labelOf, modes } from '@/data/catalog';
import type { Profile } from '@/data/types';
import { InstallRow } from '@/features/instalar/install-help';
import { BlockedSheet, ReportsSheet } from '@/features/perfil/sheets';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useAppState } from '@/store';
import { spacing } from '@/theme';

function Fact({ label, value }: { label: string; value: string }) {
  const stacked = useWindowDimensions().fontScale > 1.15;
  return (
    <View accessible style={{ flexDirection: stacked ? 'column' : 'row', columnGap: spacing.md, paddingVertical: 6 }}>
      <Txt color="sub" style={stacked ? undefined : { width: 104 }}>{label}</Txt>
      <Txt style={stacked ? undefined : { flex: 1 }}>{value}</Txt>
    </View>
  );
}

function ProfileSummary({ profile }: { profile: Profile }) {
  const { preferences } = profile;
  return (
    <>
      <Txt variant="heading" style={{ paddingTop: spacing.sm }}>Lo que ven en tus propuestas y planes</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingTop: spacing.md }}>
        <Avatar id={profile.avatarId} size={72} decorative />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="title">{profile.alias}</Txt>
          <Txt color="sub">{ageLabel(profile.ageRange)}</Txt>
        </View>
      </View>
      <View style={{ paddingTop: spacing.lg }}>
        {profile.bands.length > 0 ? <Fact label="Bandas" value={profile.bands.join(', ')} /> : null}
        <Fact label="Géneros" value={profile.genres.map((g) => labelOf(genres, g)).join(', ')} />
        <Fact label="Llegada" value={labelOf(arrivals, preferences.arrival)} />
        <Txt variant="small" color="sub" style={{ paddingTop: spacing.sm }}>
          Nadie más lo ve ni puede buscarte.
        </Txt>
      </View>
      <View style={{ paddingTop: spacing.xl, paddingBottom: spacing.md }}>
        <Txt variant="heading" style={{ paddingBottom: spacing.xs }}>Solo lo ves vos</Txt>
        <Fact label="Preferís ir" value={labelOf(modes, preferences.mode)} />
        <Fact label="Edad del resto" value={preferences.similarAge ? 'Solo gente de edad parecida' : 'Cualquier rango'} />
        <Fact label="Vas a shows" value={labelOf(frequencies, profile.frequency)} />
        <Fact label="Identidad" value="Sin verificar. La verificación llega en otra etapa." />
      </View>
    </>
  );
}

export default function PerfilScreen() {
  const { profile, blockedIds, reports } = useAppState();
  const [sheet, setSheet] = useState<'blocked' | 'reports' | null>(null);
  const count = (n: number) => (n > 0 ? <Txt color="sub" style={{ fontVariant: ['tabular-nums'] }}>{n}</Txt> : undefined);
  return (
    <Screen
      bottomInset={false}
      header={
        <Header
          variant="root"
          title="Perfil"
          right={profile ? <TextButton icon="edit" label="Editar" onPress={() => openRoute(routes.perfilEditar)} /> : null}
        />
      }
    >
      {profile ? <ProfileSummary profile={profile} /> : (
        <EmptyState
          title="Todavía no tenés perfil"
          message="Hace falta para buscar segunda o sumar una fecha."
          action={{ label: 'Crear perfil', onPress: () => openRoute(routes.onboarding(routes.perfil)) }}
        />
      )}
      <Divider />
      <InstallRow />
      <ListRow title="Seguridad" icon="shield" onPress={() => openRoute(routes.seguridad)} />
      <Divider />
      <ListRow title="Personas bloqueadas" icon="block" right={count(blockedIds.length)} onPress={() => setSheet('blocked')} />
      <Divider />
      <ListRow title="Mis reportes" icon="flag" right={count(reports.length)} onPress={() => setSheet('reports')} />
      <Divider />
      <ListRow title="Condiciones de prueba" icon="settings" onPress={() => openRoute(routes.prueba)} />
      <Divider />
      <Txt variant="small" color="sub" style={{ paddingTop: spacing.lg }}>
        Versión de prueba. Las fechas son reales y pueden cambiar. Las personas, los contadores y los chats son simulados. Todo queda en este teléfono.
      </Txt>
      <BlockedSheet visible={sheet === 'blocked'} onClose={() => setSheet(null)} />
      <ReportsSheet visible={sheet === 'reports'} onClose={() => setSheet(null)} />
    </Screen>
  );
}
