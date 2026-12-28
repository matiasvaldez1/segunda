import { createContext, use, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme';
import { TextButton } from './button';
import { Txt } from './txt';

type ToastAction = { label: string; onPress: () => void };
type Show = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<Show | null>(null);

type Footer = { id: string; height: number };
const FooterContext = createContext<((id: string, height: number | null) => void) | null>(null);

/** Cada pantalla declara el alto de su pie para que el aviso no lo tape. Vale la última que se abrió. */
export function useToastFooter(height: number) {
  const id = useId();
  const declare = use(FooterContext);
  useEffect(() => declare?.(id, height), [declare, height, id]);
  useEffect(() => () => declare?.(id, null), [declare, id]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; action?: ToastAction } | null>(null);
  const [footers, setFooters] = useState<Footer[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const count = useRef(0);

  const show = useCallback<Show>((message, action) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: ++count.current, message, action });
    if (process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    timer.current = setTimeout(() => setToast(null), action ? 6000 : 3500);
  }, []);

  const declare = useCallback((id: string, height: number | null) => {
    setFooters((all) => {
      if (height === null) return all.filter((f) => f.id !== id);
      return all.some((f) => f.id === id)
        ? all.map((f) => (f.id === id ? { id, height } : f))
        : [...all, { id, height }];
    });
  }, []);
  const footer = footers.at(-1)?.height ?? 0;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <ToastContext value={show}>
      <FooterContext value={declare}>{children}</FooterContext>
      <View
        pointerEvents="box-none"
        accessibilityLiveRegion="polite"
        style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: footer > 0 ? footer + spacing.md : insets.bottom + 84, alignItems: 'center' }}
      >
        {toast ? (
          <Animated.View
            key={toast.id}
            entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.lg,
              maxWidth: 480,
              minHeight: 48,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm,
              backgroundColor: colors.pressed,
              borderWidth: 1,
              borderColor: colors.lineStrong,
              borderRadius: radius.md,
              borderCurve: 'continuous',
            }}
          >
            <Txt variant="smallStrong" style={{ flexShrink: 1 }}>{toast.message}</Txt>
            {toast.action ? (
              <TextButton
                label={toast.action.label}
                color="green"
                onPress={() => {
                  setToast(null);
                  toast.action?.onPress();
                }}
              />
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </ToastContext>
  );
}

export function useToast(): Show {
  const show = use(ToastContext);
  if (!show) throw new Error('Falta ToastProvider');
  return show;
}
