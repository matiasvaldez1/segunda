import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import {
  Button, EmptyState, Header, IconButton, Screen, Txt,
} from '@/components';
import { useKeyboardTight } from '@/components/keyboard';
import type { Gig } from '@/data/types';
import { ChatMenu } from '@/features/chat/chat-menu';
import { ChatNotice } from '@/features/chat/chat-notice';
import { Composer } from '@/features/chat/composer';
import { DayLabel, IncomingMessage, OwnMessage, SystemMessage } from '@/features/chat/message-item';
import { chatDay, hiddenReason, isIncoming, sameCluster, unsentReason } from '@/features/chat/messages';
import { SimulatedNote } from '@/features/planes/parts';
import { useLeavePlan } from '@/features/planes/use-leave-plan';
import { usePersonActions } from '@/features/seguridad/use-person-actions';
import { dayKey, formatDateTime } from '@/lib/dates';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import {
  selectCanLeave, selectChat, selectGig, selectMessages, selectPerson, selectPlan, selectPlanPeople,
  useActions, useAppState, useNow, type Chat, type EndReason, type Message, type Plan,
} from '@/store';
import { spacing } from '@/theme';

const closedText: Partial<Record<EndReason, { title: string; message: string }>> = {
  left: { title: 'Saliste del plan', message: 'Ya no tenés acceso a este chat.' },
  blocked: { title: 'Contacto cortado', message: 'El plan terminó y el chat se cerró.' },
  dissolved: { title: 'El plan no siguió', message: 'El chat se cerró.' },
};

export default function ChatScreen() {
  const { id } = useLocalSearchParams<'/chat/[id]'>();
  const state = useAppState();
  const chat = selectChat(state, id);
  const plan = chat ? selectPlan(state, chat.planId) : null;
  const gig = chat ? selectGig(state, chat.gigId) : null;
  if (!chat || !plan || !gig) {
    return (
      <Screen header={<Header title="Chat" />}>
        <EmptyState
          title="Este chat ya no está"
          message="Los chats se borran 30 días después de archivarse."
          action={{ label: 'Ver chats', onPress: () => router.replace(routes.chats) }}
        />
      </Screen>
    );
  }

  return <ChatView chat={chat} plan={plan} gig={gig} />;
}

function ChatView({ chat, plan, gig }: { chat: Chat; plan: Plan; gig: Gig }) {
  const state = useAppState();
  const now = useNow();
  const tight = useKeyboardTight();
  const { acceptChatNotice, continueAsPair, discardMessage, markRead, retryMessage } = useActions();
  const { openPerson, report, reportPlan, sheets: personSheets } = usePersonActions(plan);
  const leave = useLeavePlan(plan, gig);
  const list = useRef<FlatList<Message>>(null);
  const focused = useIsFocused();
  const [menu, setMenu] = useState(false);
  const [retryFailed, setRetryFailed] = useState<string | null>(null);

  const messages = selectMessages(state, chat.id);
  const lastId = messages.at(-1)?.id;
  const readable = state.chatNoticeAccepted || chat.status === 'archived';

  useEffect(() => {
    if (focused && readable && lastId) markRead(chat.id);
  }, [chat.id, focused, lastId, markRead, readable]);

  const people = chat.status === 'closed'
    ? []
    : selectPlanPeople(plan).filter((p) => !state.blockedIds.includes(p.id));
  const subtitle = people.length === 0 ? null : people.length === 1 ? people[0]!.alias : `${people.length + 1} personas`;

  const header = (
    <Header right={<IconButton icon="more" label="Opciones del chat" onPress={() => setMenu(true)} />}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[gig.name, subtitle, 'Opciones del chat'].filter(Boolean).join('. ')}
        onPress={() => setMenu(true)}
        style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <Txt variant="heading" numberOfLines={1} accessibilityRole="none">{gig.name}</Txt>
        {subtitle ? <Txt variant="small" color="sub" numberOfLines={1}>{subtitle}</Txt> : null}
      </Pressable>
    </Header>
  );

  const leaveLabel = gig.status === 'cancelled' ? 'Cerrar plan' : 'Salir del plan';

  const sheets = (
    <>
      <ChatMenu
        visible={menu}
        onClose={() => setMenu(false)}
        people={people}
        leaveLabel={selectCanLeave(state, plan) ? (plan.status === 'ended' ? 'Salir del chat' : leaveLabel) : null}
        onPerson={openPerson}
        onPlan={() => openRoute(routes.plan(plan.id))}
        onSafety={() => openRoute(routes.seguridad)}
        onReport={reportPlan}
        onLeave={() => void leave()}
      />
      {personSheets}
    </>
  );

  if (chat.status === 'closed') {
    const text = closedText[plan.endReason ?? 'dissolved'] ?? closedText.dissolved!;
    const title = plan.endReason === 'left' && gig.status === 'cancelled' ? 'Cerraste el plan' : text.title;
    return (
      <Screen header={header}>
        <EmptyState title={title} message={`${text.message} Si pasó algo, todavía podés reportarlo.`} />
        <View style={{ gap: spacing.md }}>
          <Button label="Reportar" variant="secondary" onPress={reportPlan} />
          <Button label="Ver fechas" variant="secondary" onPress={() => router.navigate(routes.fechas)} />
        </View>
        {sheets}
      </Screen>
    );
  }

  if (!readable) {
    return (
      <Screen header={header} footer={<Button label="Entendido, abrir el chat" onPress={acceptChatNotice} />}>
        <ChatNotice />
        {sheets}
      </Screen>
    );
  }

  const footer = chat.status === 'archived' ? (
    <>
      <Txt variant="small" color="sub">Chat archivado. Se puede leer y reportar hasta que se borre.</Txt>
      <Button label="Reportar" variant="secondary" onPress={reportPlan} />
    </>
  ) : chat.status === 'paused' ? (
    <>
      <Txt variant="strong">{plan.pairAccepted ? 'Esperando a la otra persona' : 'Quedaron dos'}</Txt>
      <Txt variant="small" color="sub">
        {plan.pairAccepted ? 'El chat sigue si también acepta.' : 'El chat sigue solo si aceptan seguir de a dos.'}
      </Txt>
      {plan.pairAccepted || gig.status === 'cancelled' ? null : <Button label="Seguir de a dos" onPress={() => continueAsPair(plan.id)} />}
      <Button label={leaveLabel} variant="secondary" onPress={() => void leave()} />
    </>
  ) : (
    <>
      {tight ? null : <SimulatedNote text="Prueba: las respuestas son automáticas. No hay nadie del otro lado." />}
      <Composer chat={chat} onSent={() => list.current?.scrollToOffset({ offset: 0, animated: false })} />
    </>
  );

  const reversed = [...messages].reverse();
  const authors = new Set(messages.filter(isIncoming).map((m) => m.author.personId));
  const showAlias = plan.mode === 'group' || authors.size > 1;

  return (
    <Screen header={header} footer={footer} footerField={chat.status === 'open'} keyboard scroll={false} padded={false}>
      <FlatList
        ref={list}
        testID="messages"
        inverted
        data={reversed}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        indicatorStyle="white"
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}
        ListFooterComponent={
          <Txt variant="small" color="sub" style={{ textAlign: 'center', paddingTop: spacing.sm }}>
            {`${formatDateTime(gig.startsAt)}\n${gig.venue.name}`}
          </Txt>
        }
        renderItem={({ item, index }) => {
          const older = reversed[index + 1];
          const first = !sameCluster(item, older);
          const last = !sameCluster(item, reversed[index - 1]);
          const newDay = !older || dayKey(older.at) !== dayKey(item.at);
          const person = isIncoming(item) ? selectPerson(item.author.personId) : null;
          return (
            <View>
              {newDay ? <DayLabel label={chatDay(item.at, now)} /> : null}
              {item.author === 'system' ? <SystemMessage text={item.text} /> : null}
              {item.author === 'me' ? (
                <OwnMessage
                  message={item}
                  first={first}
                  last={last}
                  unsent={unsentReason(chat.status, state.network)}
                  retryFailed={retryFailed === item.id}
                  onRetry={() => setRetryFailed(retryMessage(chat.id, item.id) ? null : item.id)}
                  onDiscard={() => discardMessage(chat.id, item.id)}
                />
              ) : null}
              {person ? (
                <IncomingMessage
                  message={item}
                  person={person}
                  first={first}
                  last={last}
                  showAlias={showAlias}
                  hidden={hiddenReason(item, gig.venue.address)}
                  onOptions={() => openPerson(person, item.id)}
                  onReport={() => report(person.id, item.id)}
                />
              ) : null}
            </View>
          );
        }}
      />
      {sheets}
    </Screen>
  );
}
