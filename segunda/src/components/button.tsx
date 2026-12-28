import { useLayoutEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';

import { acceptTap } from '@/lib/double-tap';
import { colors, radius, spacing } from '@/theme';
import { Icon, type IconName } from './icon';
import { Txt } from './txt';

const looks = {
  primary: { bg: colors.green, pressed: colors.greenPressed, fg: 'onGreen', border: colors.green },
  secondary: { bg: 'transparent', pressed: colors.pressed, fg: 'ink', border: colors.outline },
  destructive: { bg: 'transparent', pressed: colors.pressed, fg: 'danger', border: colors.dangerLine },
} as const;

function useSingleTap(label: string, onPress: () => void) {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = Date.now();
  }, [label]);
  return (event?: GestureResponderEvent) => {
    if (acceptTap(event?.nativeEvent, shownAt.current)) onPress();
  };
}

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: keyof typeof looks;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label, onPress, variant = 'primary', icon, disabled = false, loading = false, accessibilityHint, testID, style,
}: ButtonProps) {
  const look = looks[variant];
  const press = useSingleTap(label, onPress);
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-busy={loading}
      disabled={inactive}
      onPress={press}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: 50,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: look.border,
          backgroundColor: pressed ? look.pressed : look.bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors[look.fg]} />
      ) : (
        <>
          <Txt variant="strong" color={look.fg} style={{ fontSize: 16, textAlign: 'center', flexShrink: 1 }}>
            {label}
          </Txt>
          {icon ? <Icon name={icon} size={19} color={colors[look.fg]} /> : null}
        </>
      )}
    </Pressable>
  );
}

export type IconButtonProps = {
  icon: IconName;
  /** Obligatorio: es lo único que lee el lector de pantalla */
  label: string;
  onPress: () => void;
  /** over: con fondo, para usar encima de una imagen */
  variant?: 'plain' | 'over' | 'primary';
  selected?: boolean;
  disabled?: boolean;
  color?: string;
  size?: number;
  testID?: string;
};

export function IconButton({
  icon, label, onPress, variant = 'plain', selected, disabled = false, color, size = 21, testID,
}: IconButtonProps) {
  const fg = color ?? (variant === 'primary' ? colors.onGreen : selected ? colors.green : colors.ink);
  const bg = variant === 'over' ? colors.overImage : variant === 'primary' ? colors.green : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // En web el estado ya lo dice la etiqueta: aria-selected no vale en un botón.
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} color={fg} size={size} filled={icon === 'save' && selected} />
    </Pressable>
  );
}

export type TextButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  color?: 'ink' | 'sub' | 'green' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function TextButton({ label, onPress, icon, color = 'ink', disabled = false, accessibilityLabel = label, testID }: TextButtonProps) {
  const press = useSingleTap(label, onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={press}
      testID={testID}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={18} color={colors[color]} /> : null}
      <Txt variant="strong" color={color} style={{ fontSize: 14 }}>
        {label}
      </Txt>
    </Pressable>
  );
}
