import type { KeyboardEvent, ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type PressableProps } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';
import { Icon, type IconName } from './icon';
import { Txt } from './txt';

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.lineStrong }} />;
}

/** Ícono centrado en el primer renglón del texto de al lado, también con el texto ampliado. */
export function LineIcon({ icon, size, line }: { icon: IconName; size: number; line: number }) {
  const scale = Math.min(useWindowDimensions().fontScale, 2);
  return <View style={{ height: line * scale, justifyContent: 'center' }}><Icon name={icon} size={size} /></View>;
}

/** Dato de una línea con su ícono: día y hora, sala. */
export function IconText({ icon, text, detail }: { icon: IconName; text: string; detail?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <LineIcon icon={icon} size={17} line={typography.body.lineHeight} />
      <View style={{ flex: 1 }}>
        <Txt>{text}</Txt>
        {detail ? <Txt variant="small" color="sub">{detail}</Txt> : null}
      </View>
    </View>
  );
}

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Reemplaza al ícono, por ejemplo con un Avatar */
  left?: ReactNode;
  /** Reemplaza a la flecha */
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function ListRow({
  title, subtitle, icon, left, right, onPress, destructive = false, disabled = false, accessibilityLabel, testID,
}: ListRowProps) {
  const tint = destructive ? 'danger' : 'ink';
  const content = (
    <>
      {left ?? (icon ? <Icon name={icon} color={colors[tint]} /> : null)}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="strong" color={tint}>{title}</Txt>
        {subtitle ? <Txt variant="small" color="sub">{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress && !destructive ? <Icon name="next" size={16} color={colors.sub} /> : null)}
    </>
  );
  const row = {
    minHeight: 56, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
  } as const;
  if (!onPress) return <View style={row} testID={testID}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join('. ')}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [row, { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

export type ChoiceProps = Omit<PressableProps, 'onPress' | 'accessibilityRole' | 'role' | 'disabled'> & {
  type?: 'radio' | 'checkbox';
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/** Base de radios y casillas. En web, Pressable solo toma la barra espaciadora en los botones. */
export function Choice({ type = 'radio', selected, onPress, disabled = false, ...props }: ChoiceProps) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat && !disabled) onPress();
  };
  return (
    <Pressable
      {...props}
      {...(process.env.EXPO_OS === 'web' ? { onKeyDown } as object : null)}
      accessibilityRole={type}
      aria-checked={selected}
      disabled={disabled}
      onPress={onPress}
    />
  );
}

export type OptionRowProps = {
  type?: 'radio' | 'checkbox';
  label: string;
  hint?: string;
  icon?: IconName;
  left?: ReactNode;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
};

export function OptionRow({
  type = 'radio', label, hint, icon, left, selected, onPress, disabled = false, testID,
}: OptionRowProps) {
  return (
    <Choice
      type={type}
      accessibilityLabel={[label, hint].filter(Boolean).join('. ')}
      selected={selected}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingVertical: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
      })}
    >
      {left ?? (icon ? <Icon name={icon} /> : null)}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="strong">{label}</Txt>
        {hint ? <Txt variant="small" color="sub">{hint}</Txt> : null}
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: type === 'radio' ? 11 : radius.sm,
          borderWidth: 1.7,
          borderColor: selected ? colors.green : colors.outline,
          backgroundColor: selected && type === 'checkbox' ? colors.green : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected && type === 'radio' ? (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green }} />
        ) : null}
        {selected && type === 'checkbox' ? <Icon name="check" size={14} color={colors.onGreen} /> : null}
      </View>
    </Choice>
  );
}

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** radio cuando solo se puede elegir uno */
  role?: 'checkbox' | 'radio';
  testID?: string;
};

export function Chip({ label, selected = false, onPress, disabled = false, role = 'checkbox', testID }: ChipProps) {
  return (
    <Choice
      type={role}
      accessibilityLabel={label}
      selected={selected}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      testID={testID}
      style={({ pressed }) => ({
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: selected ? colors.green : colors.lineStrong,
        backgroundColor: selected ? colors.green : 'transparent',
        opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
      })}
    >
      <Txt variant="smallStrong" color={selected ? 'onGreen' : 'ink'}>{label}</Txt>
    </Choice>
  );
}
