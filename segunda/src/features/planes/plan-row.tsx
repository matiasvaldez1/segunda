import { Pressable, View, useWindowDimensions } from 'react-native';

import { GigImage, Icon, TextButton, Txt } from '@/components';
import type { Gig } from '@/data/types';
import { formatDateTime } from '@/lib/dates';
import { useNow } from '@/store';
import { colors, NARROW, radius, spacing } from '@/theme';

type Props = {
  gig: Gig;
  status?: string;
  action?: string;
  onPress: () => void;
  /** Si la acción lleva a otro lado que la fila */
  onAction?: () => void;
  testID?: string;
};

export function PlanRow({ gig, status, action, onPress, onAction, testID }: Props) {
  const now = useNow();
  const narrow = useWindowDimensions().width < NARROW;
  const where = `${formatDateTime(gig.startsAt, gig.source === 'own' ? now : undefined)} · ${gig.venue.name}`;
  return (
    <View>
      {/* Debajo del contenido y no alrededor, para no anidar un botón dentro de otro. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[gig.name, where, status, onAction ? undefined : action].filter(Boolean).join('. ')}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => ({
          position: 'absolute', top: 0, bottom: 0, left: -spacing.sm, right: -spacing.sm, borderRadius: radius.md,
          backgroundColor: pressed ? colors.surface : 'transparent',
        })}
      />
      <View pointerEvents="box-none" style={{ flexDirection: narrow ? 'column' : 'row', gap: narrow ? spacing.sm : spacing.md, paddingVertical: spacing.md }}>
        <View pointerEvents="none"><GigImage gig={gig} /></View>
        <View pointerEvents="box-none" style={{ flex: narrow ? undefined : 1 }}>
          <View
            pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={{ gap: 2 }}
          >
            <Txt variant="heading" numberOfLines={2} accessibilityRole="none">{gig.name}</Txt>
            <Txt variant="small" color="sub">{where}</Txt>
            {status ? <Txt variant="small">{status}</Txt> : null}
            {action && !onAction ? (
              <Txt variant="strong" color="green" style={{ fontSize: 14, marginTop: 3 }}>{action}</Txt>
            ) : null}
          </View>
          {action && onAction ? (
            <View pointerEvents="box-none" style={{ alignItems: 'flex-start', marginTop: -7, marginBottom: -12 }}>
              <TextButton label={action} color="green" onPress={onAction} testID={testID ? `${testID}-action` : undefined} />
            </View>
          ) : null}
        </View>
        {narrow ? null : <View pointerEvents="none" style={{ justifyContent: 'center' }}><Icon name="next" size={16} color={colors.sub} /></View>}
      </View>
    </View>
  );
}
