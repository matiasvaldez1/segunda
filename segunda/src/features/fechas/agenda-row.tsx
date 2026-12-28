import { View } from 'react-native';

import { GigRow } from '@/components';
import type { Gig } from '@/data/types';
import { dayKey } from '@/lib/dates';
import { gigNoticeLabels, gigPhase, needsReconfirm, planStatusLabel, seekersLabel, selectPlanForGig, useAppState, type AppState } from '@/store';
import { colors, radius, spacing } from '@/theme';

type Status = { text: string | null; color: 'green' | 'sub' | 'danger' };

function statusOf(state: AppState, gig: Gig, now: number): Status {
  if (gig.status === 'cancelled') return { text: 'Se canceló', color: 'danger' };
  const over = gigPhase(gig, now) === 'upcoming' ? null : gig.day < dayKey(now) ? 'Empezó anoche' : 'Ya empezó';
  if (over && gig.source === 'own' && gig.status !== 'approved') return { text: over, color: 'sub' };
  if (gig.status === 'pending') return { text: 'Pendiente', color: 'sub' };
  if (gig.status === 'rejected') return { text: 'No se aprobó', color: 'danger' };
  const plan = selectPlanForGig(state, gig.id);
  if (plan && needsReconfirm(plan, gig)) return { text: 'Cambió el horario', color: 'green' };
  if (plan) return { text: planStatusLabel(plan), color: 'green' };
  if (over) return { text: over, color: 'sub' };
  if (gig.notice) return { text: gigNoticeLabels[gig.notice], color: 'sub' };
  return { text: seekersLabel(state, gig), color: 'green' };
}

export function AgendaRow({ gig, now, onPress }: { gig: Gig; now: number; onPress: (gig: Gig) => void }) {
  const { text, color } = statusOf(useAppState(), gig, now);
  return <GigRow bleed gig={gig} status={text} statusColor={color} onPress={() => onPress(gig)} />;
}

const block = { borderRadius: radius.sm, backgroundColor: colors.pressed } as const;

export function AgendaSkeleton() {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Cargando fechas" testID="agenda-loading" style={{ paddingTop: spacing.lg }}>
      <View style={[block, { width: 92, height: 14, marginHorizontal: spacing.lg, marginBottom: spacing.md }]} />
      {[168, 124, 196, 142, 156].map((width) => (
        <View key={width} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.lg }}>
          <View style={[block, { width: 64, height: 80 }]} />
          <View style={{ flex: 1, gap: spacing.sm }}>
            <View style={[block, { width, maxWidth: '90%', height: 14 }]} />
            <View style={[block, { width: 112, height: 11 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}
