import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, TextButton, Txt } from '@/components';
import type { Person } from '@/data/types';
import { formatClock } from '@/lib/dates';
import type { Message } from '@/store';
import { colors, radius, spacing } from '@/theme';

const AVATAR = 30;
const bubble = {
  maxWidth: '100%',
  paddingHorizontal: spacing.md, paddingVertical: 9, borderRadius: radius.lg, borderCurve: 'continuous',
} as const;

export function DayLabel({ label }: { label: string }) {
  return <Txt variant="small" color="sub" style={{ textAlign: 'center', marginTop: spacing.lg }}>{label}</Txt>;
}

export function SystemMessage({ text }: { text: string }) {
  return (
    <Txt variant="small" color="sub" style={{ textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.xl }}>
      {text}
    </Txt>
  );
}

type OwnProps = { message: Message; first: boolean; last: boolean; /** Por qué no se puede reintentar, o null si se puede */ unsent: string | null; retryFailed: boolean; onRetry: () => void; onDiscard: () => void };

export function OwnMessage({ message, first, last, unsent, retryFailed, onRetry, onDiscard }: OwnProps) {
  const failed = message.status !== 'sent';
  const status = message.status === 'held'
    ? 'Retenido. No se entregó.'
    : unsent ?? (retryFailed ? 'Sigue sin enviarse. Probá en un rato.' : 'No se envió.');
  return (
    <View style={{ alignItems: 'flex-end', marginTop: first ? spacing.md : 3, paddingLeft: 56 }}>
      <View
        accessible
        accessibilityLabel={`Vos: ${message.text}. ${failed ? status : formatClock(message.at)}`}
        style={[bubble, {
          backgroundColor: failed ? 'transparent' : colors.pressed,
          borderWidth: 1,
          borderColor: failed ? colors.lineStrong : colors.pressed,
        }]}
      >
        <Txt color={failed ? 'sub' : 'ink'}>{message.text}</Txt>
      </View>
      {failed ? (
        <View style={{ alignItems: 'flex-end', marginTop: spacing.xs }}>
          <Txt variant="small" color={message.status === 'held' ? 'danger' : 'sub'} accessibilityLiveRegion="polite" style={{ textAlign: 'right' }}>
            {status}
          </Txt>
          <View style={{ flexDirection: 'row', gap: spacing.lg }}>
            <TextButton label="Descartar" color="sub" onPress={onDiscard} />
            {message.status === 'pending' && !unsent ? <TextButton label="Reintentar" color="green" onPress={onRetry} /> : null}
          </View>
        </View>
      ) : last ? (
        <Txt variant="caption" color="sub" style={{ marginTop: spacing.xs }} aria-hidden>{formatClock(message.at)}</Txt>
      ) : null}
    </View>
  );
}

type IncomingProps = {
  message: Message;
  person: Person;
  first: boolean;
  last: boolean;
  showAlias: boolean;
  hidden: string | null;
  onOptions: () => void;
  onReport: () => void;
};

export function IncomingMessage({ message, person, first, last, showAlias, hidden, onOptions, onReport }: IncomingProps) {
  const [revealed, setRevealed] = useState(false);
  const covered = hidden !== null && !revealed;
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: first ? spacing.md : 3, paddingRight: 40 }}>
      <View style={{ width: AVATAR }}>
        {first ? <Avatar id={person.avatarId} color={person.avatarColor} size={AVATAR} decorative /> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        {first && showAlias ? (
          <Txt variant="smallStrong" color="sub" style={{ marginBottom: 3 }} aria-hidden>{person.alias}</Txt>
        ) : null}
        {covered ? (
          <View style={[bubble, { borderWidth: 1, borderColor: colors.lineStrong }]}>
            <Txt variant="strong" color="sub" accessibilityLabel={`${person.alias}: mensaje oculto`}>Mensaje oculto</Txt>
            <Txt variant="small" color="sub">{hidden}</Txt>
          </View>
        ) : (
          <Pressable
            onLongPress={onOptions}
            delayLongPress={350}
            accessibilityLabel={`${person.alias}: ${message.text}. ${formatClock(message.at)}`}
            accessibilityHint="Mantené apretado para reportar o bloquear"
            accessibilityActions={[{ name: 'longpress', label: 'Opciones del mensaje' }]}
            onAccessibilityAction={onOptions}
            testID={`message-${message.id}`}
            style={({ pressed }) => [bubble, { backgroundColor: pressed ? colors.pressed : colors.surface }]}
          >
            <Txt>{message.text}</Txt>
          </Pressable>
        )}
        {hidden !== null ? (
          <View style={{ flexDirection: 'row', gap: spacing.lg }}>
            <TextButton label={revealed ? 'Ocultar' : 'Ver igual'} color="sub" onPress={() => setRevealed(!revealed)} />
            <TextButton label="Reportar" color="danger" onPress={onReport} />
          </View>
        ) : last ? (
          <Txt variant="caption" color="sub" style={{ marginTop: spacing.xs }} aria-hidden>{formatClock(message.at)}</Txt>
        ) : null}
      </View>
    </View>
  );
}
