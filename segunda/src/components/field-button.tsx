import { Pressable, View } from 'react-native';

import { colors, spacing } from '@/theme';
import { Icon, type IconName } from './icon';
import { Txt } from './txt';

export type FieldButtonProps = {
  label: string;
  value: string | null;
  placeholder: string;
  icon?: IconName;
  error?: string | null;
  onPress: () => void;
  testID?: string;
};

/** Campo que abre otra pantalla o un selector. Se ve igual que TextField. */
export function FieldButton({ label, value, placeholder, icon, error, onPress, testID }: FieldButtonProps) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${value ?? placeholder}`}
        accessibilityHint={error ?? undefined}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => ({ gap: spacing.xs, opacity: pressed ? 0.6 : 1 })}
      >
        <Txt variant="strong">{label}</Txt>
        <View
          style={{
            minHeight: 44,
            paddingVertical: spacing.sm,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: error ? colors.danger : colors.outline,
          }}
        >
          {icon ? <Icon name={icon} size={18} color={colors.sub} /> : null}
          <Txt color={value ? 'ink' : 'sub'} style={{ flex: 1, fontSize: 16 }}>{value ?? placeholder}</Txt>
          <Icon name="next" size={16} color={colors.sub} />
        </View>
      </Pressable>
      {error ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  );
}
