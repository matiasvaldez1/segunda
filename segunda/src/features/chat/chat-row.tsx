import { Pressable, View } from 'react-native';

import { GigImage, Txt } from '@/components';
import {
  selectGig, selectMessages, selectPerson, selectUnread, useNow, useStore, type Chat, type Message,
} from '@/store';
import { spacing } from '@/theme';
import { chatTime, hiddenReason, isIncoming } from './messages';

function preview(message: Message | undefined, venueAddress?: string): string {
  if (!message) return 'Sin mensajes';
  if (message.author === 'me') {
    if (message.status === 'held') return 'Vos: mensaje retenido';
    return `${message.status === 'pending' ? 'Sin enviar' : 'Vos'}: ${message.text}`;
  }
  if (!isIncoming(message)) return message.text;
  const alias = selectPerson(message.author.personId)?.alias;
  return `${alias}: ${hiddenReason(message, venueAddress) ? 'mensaje oculto' : message.text}`;
}

export function ChatRow({ chat, onPress }: { chat: Chat; onPress: () => void }) {
  const now = useNow();
  const gig = useStore((s) => selectGig(s, chat.gigId));
  const last = useStore((s) => selectMessages(s, chat.id).at(-1));
  const unread = useStore((s) => selectUnread(s, chat.id));
  if (!gig) return null;
  const text = chat.status === 'paused' ? 'En pausa: quedaron dos' : preview(last, gig.venue.address);
  const time = chatTime(last?.at ?? chat.createdAt, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[gig.name, unread ? `${unread} sin leer` : null, text, time].filter(Boolean).join('. ')}
      onPress={onPress}
      testID={`chat-${chat.id}`}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, opacity: pressed ? 0.6 : 1,
      })}
    >
      <GigImage gig={gig} size={56} />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
          <Txt variant="heading" numberOfLines={1} accessibilityRole="none" style={{ flex: 1 }}>{gig.name}</Txt>
          <Txt variant="small" color="sub">{time}</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Txt variant={unread ? 'smallStrong' : 'small'} color={unread ? 'ink' : 'sub'} numberOfLines={1} style={{ flex: 1 }}>{text}</Txt>
          {unread ? <Txt variant="smallStrong" color="green" style={{ fontVariant: ['tabular-nums'] }}>{unread}</Txt> : null}
        </View>
      </View>
    </Pressable>
  );
}
