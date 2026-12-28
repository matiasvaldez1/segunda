import { router } from 'expo-router';
import { Fragment } from 'react';

import { Divider, EmptyState, Header, Screen, Txt } from '@/components';
import { ChatRow } from '@/features/chat/chat-row';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { selectChats, useStore, type Chat } from '@/store';
import { spacing } from '@/theme';

function ChatList({ chats }: { chats: Chat[] }) {
  return chats.map((chat, i) => (
    <Fragment key={chat.id}>
      {i > 0 ? <Divider /> : null}
      <ChatRow chat={chat} onPress={() => openRoute(routes.chat(chat.id))} />
    </Fragment>
  ));
}

export default function ChatsScreen() {
  const chats = useStore(selectChats);
  const current = chats.filter((c) => c.status !== 'archived');
  const archived = chats.filter((c) => c.status === 'archived');
  return (
    <Screen bottomInset={false} header={<Header variant="root" title="Chats" />}>
      {current.length > 0 ? <ChatList chats={current} /> : (
        <EmptyState
          title="No tenés chats abiertos"
          message="Se abre uno cuando todas las personas de una propuesta aceptan ir."
          action={{ label: 'Ver fechas', onPress: () => router.navigate(routes.fechas) }}
        />
      )}
      {archived.length > 0 ? (
        <>
          <Txt variant="heading" style={{ marginTop: spacing.xl, marginBottom: spacing.xs }}>Archivados</Txt>
          <ChatList chats={archived} />
        </>
      ) : null}
    </Screen>
  );
}
