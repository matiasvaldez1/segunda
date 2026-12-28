import type { ComponentRef, ReactNode, Ref } from 'react';
import type { ScrollView, ScrollViewProps } from 'react-native';
import {
  KeyboardAvoidingView, KeyboardAwareScrollView, KeyboardProvider, KeyboardStickyView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

export { KeyboardProvider };
export type KeyboardScrollProps = ScrollViewProps & { footerHeight?: number; scrollRef?: Ref<ComponentRef<typeof ScrollView>> };

export function KeyboardScroll({ footerHeight = 0, scrollRef, ...props }: KeyboardScrollProps) {
  return <KeyboardAwareScrollView ref={scrollRef as Ref<KeyboardAwareScrollViewRef>} bottomOffset={footerHeight + 16} {...props} />;
}

export function KeyboardFooter({ children, inset }: { children: ReactNode; inset: number }) {
  return <KeyboardStickyView offset={{ closed: 0, opened: inset }}>{children}</KeyboardStickyView>;
}

export function KeyboardFill({ children, inset }: { children: ReactNode; inset: number }) {
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-inset} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** Solo en web: ver Teclado en la web en docs/contrato.md. */
export const useKeyboardTight = () => false;

/** En web evita que un botón le saque el foco al campo. */
export function KeyboardKeep({ children }: { children: ReactNode; disabled?: boolean }) {
  return children;
}

/** En web cierra el teclado al arrastrar; acá alcanza con `keyboardDismissMode`. */
export function KeyboardDragArea({ children }: { children: ReactNode }) {
  return children;
}
