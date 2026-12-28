import { View } from 'react-native';

import { useUpdate } from '@/lib/app-version.web';
import { useHasUnsaved } from '@/lib/unsaved.web';
import { useStartup } from '@/store';
import { colors, spacing } from '@/theme';
import { TextButton } from './button';
import { Txt } from './txt';

const texts = {
  ready: 'Hay una versión nueva.',
  updating: 'Actualizando.',
  offline: 'No pudimos conectarnos. Fijate si tenés señal y probá de nuevo.',
  stuck: 'No se pudo actualizar. Cerrá la página y volvé a abrirla.',
  unsafe: 'Hay una versión nueva, pero no pudimos guardar lo último que hiciste. No la cierres y probá de nuevo.',
};

/** No ofrece recargar mientras haya algo escrito que se perdería. */
export function UpdateBanner() {
  const next = useUpdate();
  const unsaved = useHasUnsaved();
  const { status } = useStartup();
  // Esa pantalla ya tiene su propio botón para actualizar.
  if (!next || status === 'newer') return null;
  const text = unsaved ? 'Hay una versión nueva. Terminá lo que estás haciendo y después actualizá.' : texts[next.status];
  return (
    <View
      accessibilityLiveRegion="polite"
      testID="update-banner"
      style={{
        minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md,
        paddingHorizontal: spacing.lg, backgroundColor: colors.surface,
      }}
    >
      <Txt variant="small" color="sub" style={{ flexShrink: 1, paddingVertical: spacing.sm }}>{text}</Txt>
      {unsaved || next.status === 'updating' ? null : <TextButton label={next.status === 'ready' ? 'Actualizar' : 'Reintentar'} color="green" onPress={next.update} />}
    </View>
  );
}
