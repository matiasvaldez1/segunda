import { Text, type TextProps } from 'react-native';

import { colors, typography, type ColorName, type TextVariant } from '@/theme';

export type TxtProps = TextProps & { variant?: TextVariant; color?: ColorName };

const headings: TextVariant[] = ['display', 'title', 'heading'];

export function Txt({ variant = 'body', color = 'ink', style, ...props }: TxtProps) {
  return (
    <Text
      accessibilityRole={headings.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={variant === 'display' || variant === 'title' ? 1.6 : 2}
      {...props}
      style={[typography[variant], { color: colors[color] }, style]}
    />
  );
}
