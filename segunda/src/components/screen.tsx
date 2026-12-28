import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/store';
import { colors, MAX_WIDTH, spacing } from '@/theme';
import { KeyboardFill, KeyboardFooter, KeyboardScroll, useKeyboardTight } from './keyboard';
import { OfflineBanner } from './states';
import { useToastFooter } from './toast';
import { UpdateBanner } from './update-banner';

export type ScreenProps = {
  children: ReactNode;
  /** Fijo arriba, normalmente <Header /> */
  header?: ReactNode;
  /** Fijo abajo, para la acción principal o el campo del chat */
  footer?: ReactNode;
  /** true si se escribe en el pie: en web, los demás se esconden cuando el teclado casi no deja alto */
  footerField?: boolean;
  /** false cuando el contenido ya es una lista o un mapa */
  scroll?: boolean;
  /** true si la pantalla tiene campos de texto; 'footer' si además trae su propio KeyboardScroll, que ya cuenta el teclado */
  keyboard?: boolean | 'footer';
  /** Margen lateral de 18 */
  padded?: boolean;
  /** false para que una imagen llegue hasta arriba */
  topInset?: boolean;
  /** false dentro de las pestañas, donde la barra ya cubre el margen inferior */
  bottomInset?: boolean;
  offlineBanner?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  onScroll?: ScrollViewProps['onScroll'];
  testID?: string;
};

const centered = { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' } as const;

export function Screen({
  children, header, footer, footerField = false, scroll = true, keyboard = false, padded = true, topInset = true, bottomInset = true,
  offlineBanner = true, contentStyle, scrollRef, onScroll, testID,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const offline = useStore((s) => s.network === 'offline');
  const [footerHeight, setFooterHeight] = useState(0);
  const bottom = bottomInset ? insets.bottom : 0;
  const padding = padded ? spacing.lg : 0;
  const tight = useKeyboardTight();
  useToastFooter(footer ? footerHeight : 0);

  const fill = keyboard === true && !scroll;

  const footerView = footer ? (
    <View
      onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
      style={{
        display: tight && !footerField ? 'none' : 'flex',
        backgroundColor: colors.paper,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.lineStrong,
        paddingBottom: bottom,
      }}
    >
      <View style={[centered, { paddingHorizontal: spacing.lg, paddingVertical: tight ? spacing.xs : spacing.md, gap: spacing.sm }]}>{footer}</View>
    </View>
  ) : null;

  const scrollProps = {
    keyboardShouldPersistTaps: 'handled',
    keyboardDismissMode: 'interactive',
    indicatorStyle: 'white',
    onScroll,
    scrollEventThrottle: 32,
    style: { flex: 1 },
    contentContainerStyle: [
      centered,
      { flexGrow: 1, paddingHorizontal: padding, paddingBottom: spacing.xl + (footer ? 0 : bottom) },
      contentStyle,
    ],
  } as const;

  const body = !scroll ? (
    <View style={[centered, { flex: 1, paddingHorizontal: padding }, contentStyle]}>{children}</View>
  ) : keyboard ? (
    <KeyboardScroll footerHeight={footerHeight} scrollRef={scrollRef} {...scrollProps}>{children}</KeyboardScroll>
  ) : (
    <ScrollView ref={scrollRef} {...scrollProps}>{children}</ScrollView>
  );

  const content = (
    <>
      {header ? <View style={centered}>{header}</View> : null}
      {offline && offlineBanner && !tight ? <OfflineBanner /> : null}
      {offlineBanner && !tight ? <UpdateBanner /> : null}
      {body}
      {footerView && keyboard && !fill ? <KeyboardFooter inset={bottom}>{footerView}</KeyboardFooter> : footerView}
    </>
  );

  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: colors.paper, paddingTop: topInset ? insets.top : 0 }}>
      {fill ? <KeyboardFill inset={bottom}>{content}</KeyboardFill> : content}
    </View>
  );
}
