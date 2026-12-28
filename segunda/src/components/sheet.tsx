import { createContext, use, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion, SlideInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, MAX_WIDTH, radius, spacing } from '@/theme';
import { Button } from './button';
import type { IconName } from './icon';
import { Divider, ListRow } from './rows';
import { useSheetFocus } from './sheet-focus';
import { Txt } from './txt';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Fijo abajo: queda a la vista aunque el contenido no entre */
  footer?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  /** Se llama cuando la hoja terminó de cerrarse. Navegar o abrir otra hoja desde acá. */
  onClosed?: () => void;
};

// En iOS accessibilityViewIsModal deja el fondo fuera de VoiceOver: la manija y el gesto de escape también cierran.
export function Sheet({ visible, onClose, title, children, footer, scrollRef, onClosed }: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  const wasVisible = useRef(false);
  const closed = useRef(onClosed);
  const onDismiss = useSheetFocus(visible);

  useEffect(() => {
    closed.current = onClosed;
  }, [onClosed]);

  // onDismiss solo existe en iOS; en el resto alcanza con esperar el fundido.
  useEffect(() => {
    if (visible) {
      wasVisible.current = true;
      y.set(0);
      return;
    }
    if (!wasVisible.current) return;
    wasVisible.current = false;
    const timer = setTimeout(() => closed.current?.(), process.env.EXPO_OS === 'ios' ? 420 : 60);
    return () => clearTimeout(timer);
  }, [visible, y]);

  const drag = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 900) scheduleOnRN(onClose);
      else y.set(withTiming(0, { duration: 160, reduceMotion: ReduceMotion.System }));
    });
  const dragged = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          onPress={onClose}
          style={{ position: 'absolute', inset: 0, backgroundColor: colors.scrim }}
        />
        <Animated.View accessibilityViewIsModal onAccessibilityEscape={onClose} entering={reduced ? undefined : SlideInDown.duration(220)}>
          <Animated.View
            style={[
              {
                width: '100%',
                maxWidth: MAX_WIDTH,
                alignSelf: 'center',
                maxHeight: height - insets.top - 40,
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.sheet,
                borderTopRightRadius: radius.sheet,
                borderCurve: 'continuous',
                paddingBottom: insets.bottom + spacing.md,
              },
              dragged,
            ]}
          >
            <GestureDetector gesture={drag}>
              <View style={{ paddingTop: spacing.sm, paddingBottom: spacing.sm, paddingHorizontal: spacing.lg, gap: spacing.md }}>
                <View {...(process.env.EXPO_OS === 'ios' ? { accessible: true, accessibilityRole: 'button', accessibilityLabel: 'Cerrar', onAccessibilityTap: onClose } as const : null)}
                  style={{ width: 34, height: 4, borderRadius: 2, backgroundColor: colors.outline, alignSelf: 'center' }} />
                {title ? <Txt variant="heading">{title}</Txt> : null}
              </View>
            </GestureDetector>
            <ScrollView ref={scrollRef} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: spacing.lg }} bounces={false}>
              {children}
            </ScrollView>
            {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>{footer}</View> : null}
          </Animated.View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Cierra la hoja y recién después ejecuta la acción, así puede navegar o abrir otra hoja. */
export function useCloseThen(onClose: () => void) {
  const pending = useRef<(() => void) | null>(null);
  const closeThen = (action: () => void) => {
    pending.current = action;
    onClose();
  };
  const onClosed = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  return { closeThen, onClosed };
}

export type SheetAction = {
  label: string;
  hint?: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
};

export type ActionSheetProps = { visible: boolean; onClose: () => void; title?: string; actions: SheetAction[] };

export function ActionSheet({ visible, onClose, title, actions }: ActionSheetProps) {
  const { closeThen, onClosed } = useCloseThen(onClose);
  return (
    <Sheet visible={visible} onClose={onClose} title={title} onClosed={onClosed}>
      {actions.map((action, i) => (
        <View key={action.label}>
          {i > 0 ? <Divider /> : null}
          <ListRow
            title={action.label}
            subtitle={action.hint}
            icon={action.icon}
            destructive={action.destructive}
            right={<View />}
            onPress={() => closeThen(action.onPress)}
          />
        </View>
      ))}
    </Sheet>
  );
}

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [visible, setVisible] = useState(false);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const answer = useRef(false);

  const settle = useCallback(() => {
    const resolve = resolver.current;
    resolver.current = null;
    resolve?.(answer.current);
  }, []);

  const confirm = useCallback<Confirm>((next) => {
    resolver.current?.(false);
    answer.current = false;
    setOptions(next);
    setVisible(true);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (value: boolean) => {
    answer.current = value;
    setVisible(false);
  };

  return (
    <ConfirmContext value={confirm}>
      {children}
      <Sheet visible={visible} onClose={() => close(false)} title={options?.title} onClosed={settle}>
        <View style={{ gap: spacing.md, paddingBottom: spacing.xs }}>
          {options?.message ? <Txt color="sub">{options.message}</Txt> : null}
          <Button
            label={options?.confirmLabel ?? ''}
            variant={options?.destructive ? 'destructive' : 'primary'}
            onPress={() => close(true)}
            testID="confirm-accept"
          />
          <Button label={options?.cancelLabel ?? 'Cancelar'} variant="secondary" onPress={() => close(false)} testID="confirm-cancel" />
        </View>
      </Sheet>
    </ConfirmContext>
  );
}

export function useConfirm(): Confirm {
  const confirm = use(ConfirmContext);
  if (!confirm) throw new Error('Falta ConfirmProvider');
  return confirm;
}
