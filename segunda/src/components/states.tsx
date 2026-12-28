import { View } from 'react-native';

import { colors, spacing } from '@/theme';
import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Txt } from './txt';

export type EmptyStateProps = {
  title: string;
  message?: string;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, message, icon, action }: EmptyStateProps) {
  return (
    <View style={{ paddingVertical: spacing.xxl, gap: spacing.sm, alignItems: 'flex-start' }}>
      {icon ? <Icon name={icon} size={26} color={colors.sub} /> : null}
      <Txt variant="heading">{title}</Txt>
      {message ? <Txt color="sub">{message}</Txt> : null}
      {action ? <Button label={action.label} onPress={action.onPress} variant="secondary" style={{ marginTop: spacing.sm }} /> : null}
    </View>
  );
}

export type ErrorStateProps = { title?: string; message?: string; onRetry: () => void };

export function ErrorState({
  title = 'No pudimos cargar esto', message = 'Puede ser un problema nuestro. Probá de nuevo.', onRetry,
}: ErrorStateProps) {
  return (
    <View accessibilityRole="alert">
      <EmptyState icon="warning" title={title} message={message} action={{ label: 'Reintentar', onPress: onRetry }} />
    </View>
  );
}

export function OfflineBanner() {
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        backgroundColor: colors.surface,
      }}
    >
      <Icon name="offline" size={16} color={colors.sub} />
      <Txt variant="small" color="sub" style={{ flexShrink: 1 }}>Sin conexión. Mostramos lo último guardado.</Txt>
    </View>
  );
}
