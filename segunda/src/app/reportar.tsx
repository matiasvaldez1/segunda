import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, View, type ScrollView } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import {
  Avatar, Button, Divider, EmptyState, FieldButton, Header, ListRow, OptionRow, Screen, Sheet, TextField, Txt,
} from '@/components';
import { hiddenReason, isIncoming } from '@/features/chat/messages';
import { useBlock } from '@/features/seguridad/use-block';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { formatClock } from '@/lib/dates';
import { goBack } from '@/lib/navigation';
import { parseReportTarget, type ReportParams } from '@/lib/routes';
import {
  MAX_REPORT_TEXT, reportCategories, selectCanReport, selectGig, selectMessages, selectPerson, selectPlan, selectReportablePeople, useActions,
  useAppState, type Message, type ReportCategory, type ReportTarget,
} from '@/store';
import { spacing } from '@/theme';

const NO_REASON = 'Elegí un motivo.';
const gigCategories: ReportCategory[] = ['fecha-falsa', 'estafa', 'agresion', 'otro'];

export default function ReportarScreen() {
  const params = useLocalSearchParams<ReportParams>();
  const state = useAppState();
  // Se valida al abrir: bloquear o que se borre el chat no tiene que cerrar un reporte en curso.
  const [target] = useState(() => {
    const parsed = parseReportTarget(params);
    return parsed && selectCanReport(state, parsed) ? parsed : null;
  });
  if (!target) {
    return (
      <Screen header={<Header title="Reportar" />}>
        <EmptyState title="No encontramos qué reportar" message="Volvé y elegí la persona, el mensaje o la fecha." />
      </Screen>
    );
  }
  return <ReportForm target={target} />;
}

function ReportForm({ target }: { target: ReportTarget }) {
  const state = useAppState();
  const { submitReport } = useActions();
  const [personId, setPersonId] = useState(target.personId);
  const [messageId, setMessageId] = useState(target.messageId);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const sending = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const reasonsY = useRef(0);
  const reduced = useReducedMotion();
  const dirty = category !== null || text.trim() !== '' || personId !== target.personId || messageId !== target.messageId;
  useConfirmDiscard(dirty && !reportId, '¿Descartar el reporte?');

  const plan = target.planId ? selectPlan(state, target.planId) : null;
  const block = useBlock(plan);
  const gig = selectGig(state, target.gigId ?? plan?.gigId ?? '');
  const person = personId ? selectPerson(personId) : null;
  const messages = (target.chatId ? selectMessages(state, target.chatId) : []).filter(isIncoming);
  const quote = (m: Message) => (hiddenReason(m, gig?.venue.address) ? 'Mensaje oculto' : m.text);
  const candidates = messages.filter((m) => !personId || m.author.personId === personId);
  const message = messages.find((m) => m.id === messageId);
  const options = target.kind === 'plan' && plan ? selectReportablePeople(plan) : [];
  const categories = target.kind === 'gig'
    ? reportCategories.filter((c) => gigCategories.includes(c.value)).sort((a, b) => gigCategories.indexOf(a.value) - gigCategories.indexOf(b.value))
    : reportCategories.filter((c) => target.kind === 'plan' || c.value !== 'fecha-falsa');

  const send = () => {
    if (sending.current) return;
    if (!category) {
      setMissing(true);
      scroll.current?.scrollTo({ y: reasonsY.current, animated: !reduced });
      if (process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(NO_REASON);
      return;
    }
    sending.current = true;
    const kind = messageId ? 'message' : personId ? 'person' : target.kind;
    setReportId(submitReport({ ...target, kind, personId, messageId }, category, text));
  };

  if (reportId) {
    const queued = state.reports.find((r) => r.id === reportId)?.status === 'queued';
    const canBlock = person && !state.blockedIds.includes(person.id);
    return (
      <Screen
        header={<Header title="Reportar" backIcon="close" />}
        footer={<Button label="Listo" onPress={goBack} />}
      >
        <View accessibilityLiveRegion="polite" style={{ gap: spacing.md, paddingTop: spacing.md }}>
          <Txt variant="title">Reporte guardado</Txt>
          <Txt color="sub">
            En esta versión de prueba queda solo en tu teléfono. Nadie lo recibe ni lo revisa.
          </Txt>
          <Txt color="sub">
            {queued ? 'Está pendiente porque no hay conexión. ' : ''}Podés verlo en Perfil, Mis reportes.
          </Txt>
          {person && !canBlock ? <Txt color="sub">{`${person.alias} está en tu lista de bloqueos.`}</Txt> : null}
          <Txt color="sub">Si estás en peligro ahora, llamá al 911.</Txt>
          {canBlock ? (
            <Button
              label={`Bloquear a ${person.alias}`}
              variant="destructive"
              onPress={() => void block(person, { offerReport: false })}
            />
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      keyboard
      scrollRef={scroll}
      header={<Header title="Reportar" />}
      footer={
        <>
          {missing ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{NO_REASON}</Txt> : null}
          <Button label="Guardar reporte" onPress={send} />
        </>
      }
    >
      {person ? (
        <ListRow
          title={person.alias}
          subtitle={gig?.name}
          left={<Avatar id={person.avatarId} color={person.avatarColor} size={36} decorative />}
        />
      ) : gig ? <ListRow title={gig.name} subtitle={target.kind === 'plan' ? 'Plan' : gig.venue.name} icon="calendar" /> : null}

      {options.length > 0 ? (
        <View style={{ paddingTop: spacing.md }} accessibilityRole="radiogroup" accessibilityLabel="Sobre quién">
          <Txt variant="heading">Sobre quién</Txt>
          <OptionRow
            label="El plan en general"
            selected={!personId}
            onPress={() => {
              setPersonId(undefined);
              setMessageId(undefined);
            }}
          />
          {options.map((option) => (
            <OptionRow
              key={option.id}
              label={option.alias}
              left={<Avatar id={option.avatarId} color={option.avatarColor} size={32} decorative />}
              selected={personId === option.id}
              onPress={() => {
                setPersonId(option.id);
                if (message?.author.personId !== option.id) setMessageId(undefined);
              }}
            />
          ))}
        </View>
      ) : null}

      <View
        style={{ paddingTop: spacing.lg }} accessibilityRole="radiogroup" accessibilityLabel="Qué pasó"
        onLayout={(e) => {
          reasonsY.current = e.nativeEvent.layout.y;
        }}
      >
        <Txt variant="heading">Qué pasó</Txt>
        {categories.map((c, i) => (
          <View key={c.value}>
            {i > 0 ? <Divider /> : null}
            <OptionRow
              label={c.label}
              selected={category === c.value}
              onPress={() => {
                setCategory(c.value);
                setMissing(false);
              }}
            />
          </View>
        ))}
      </View>

      <View style={{ gap: spacing.xl, paddingTop: spacing.xl }}>
        {candidates.length > 0 ? (
          <FieldButton
            label="Mensaje (opcional)"
            icon="chat"
            value={message ? quote(message) : null}
            placeholder="Señalar un mensaje"
            onPress={() => setPicking(true)}
          />
        ) : null}
        <TextField
          label="Detalle (opcional)"
          placeholder="Contá qué pasó"
          multiline
          maxLength={MAX_REPORT_TEXT}
          counter
          value={text}
          onChangeText={setText}
        />
        <Txt variant="small" color="sub">
          Es privado y no bloquea. En esta versión de prueba el reporte queda solo en tu teléfono.
        </Txt>
      </View>

      <Sheet visible={picking} onClose={() => setPicking(false)} title="Elegí un mensaje">
        <OptionRow
          label="Ninguno"
          selected={!messageId}
          onPress={() => {
            setMessageId(undefined);
            setPicking(false);
          }}
        />
        {[...candidates].reverse().map((m) => (
          <View key={m.id}>
            <Divider />
            <OptionRow
              label={quote(m)}
              hint={`${selectPerson(m.author.personId)?.alias} · ${formatClock(m.at)}`}
              selected={messageId === m.id}
              onPress={() => {
                setMessageId(m.id);
                setPersonId(m.author.personId);
                setPicking(false);
              }}
            />
          </View>
        ))}
      </Sheet>
    </Screen>
  );
}
