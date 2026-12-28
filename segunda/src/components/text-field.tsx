import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { colors, spacing, typography } from '@/theme';
import { Txt } from './txt';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** Muestra el contador; requiere maxLength */
  counter?: boolean;
};

export function TextField({ label, hint, error, counter, multiline, onFocus, onBlur, ...props }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const border = error ? colors.danger : focused ? colors.ink : colors.outline;
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variant="strong">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        aria-invalid={Boolean(error)}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.green}
        keyboardAppearance="dark"
        maxFontSizeMultiplier={2}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          typography.body,
          {
            lineHeight: undefined,
            fontSize: 16,
            color: colors.ink,
            minHeight: multiline ? 96 : 44,
            paddingVertical: spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: border,
          },
          process.env.EXPO_OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />
      {error || hint || counter ? (
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Txt variant="small" color={error ? 'danger' : 'sub'} style={{ flex: 1 }} accessibilityLiveRegion={error ? 'polite' : 'none'}>
            {error ?? hint ?? ''}
          </Txt>
          {counter && props.maxLength ? (
            <Txt variant="small" color="sub" style={{ fontVariant: ['tabular-nums'] }}>
              {`${props.value?.length ?? 0}/${props.maxLength}`}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
