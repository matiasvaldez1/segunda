import { useId, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { goBackOr } from '@/lib/navigation';
import { colors, NARROW, spacing } from '@/theme';
import { IconButton } from './button';
import { useKeyboardTight } from './keyboard';
import { wordmark } from './logo-paths';
import { Txt } from './txt';

export type HeaderProps = {
  title?: string;
  /** root: título grande de pestaña, sin volver. stack: volver y título chico. */
  variant?: 'root' | 'stack';
  /** Reemplaza al texto del título, por ejemplo con el logo o con alias y avatar */
  children?: ReactNode;
  right?: ReactNode;
  /** Por defecto vuelve a la pantalla anterior, o a Fechas si no hay ninguna */
  onBack?: () => void;
  backIcon?: 'back' | 'close';
};

export function Header({ title, variant = 'stack', children, right, onBack, backIcon = 'back' }: HeaderProps) {
  const id = useId();
  const root = variant === 'root';
  const tight = useKeyboardTight();
  if (tight) return null;
  return (
    <View
      style={{
        minHeight: root ? 60 : 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingLeft: root ? spacing.lg : 6,
        paddingRight: root ? spacing.lg : 6,
      }}
    >
      {root ? null : (
        <IconButton icon={backIcon} label={backIcon === 'close' ? 'Cerrar' : 'Volver'} onPress={onBack ?? (() => goBackOr('/', id))} />
      )}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {children ?? (title ? <Txt variant={root ? 'title' : 'heading'} numberOfLines={root ? 2 : 1} accessibilityRole="header">{title}</Txt> : null)}
      </View>
      {right ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>{right}</View> : null}
    </View>
  );
}

export function Logo() {
  const { width, fontScale } = useWindowDimensions();
  const height = Math.round((width < NARROW ? 24 : 30) * Math.min(fontScale, 1.2));
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Segunda" style={{ alignSelf: 'flex-start' }}>
      <Svg width={Math.ceil((height * wordmark.width) / wordmark.height)} height={height} viewBox={wordmark.viewBox} aria-hidden>
        <Path d={wordmark.letters} fill={colors.ink} />
        <Circle {...wordmark.dot} fill={colors.green} />
      </Svg>
    </View>
  );
}
