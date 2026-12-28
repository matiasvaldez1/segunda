import { useState } from 'react';
import { View } from 'react-native';

import { Avatar, Divider, Sheet, TextButton, Txt } from '@/components';
import { chatDay } from '@/features/chat/messages';
import { reportCategories, selectBlockedPeople, useActions, useAppState, useNow, type ReportTarget } from '@/store';
import { spacing } from '@/theme';

type Props = { visible: boolean; onClose: () => void };

export function BlockedSheet({ visible, onClose }: Props) {
  const people = selectBlockedPeople(useAppState());
  const { unblockPerson } = useActions();
  const [last, setLast] = useState<string | null>(null);
  return (
    <Sheet visible={visible} onClose={onClose} onClosed={() => setLast(null)} title="Personas bloqueadas">
      {people.map((person, i) => (
        <View key={person.id}>
          {i > 0 ? <Divider /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60 }}>
            <Avatar id={person.avatarId} color={person.avatarColor} size={36} decorative />
            <Txt variant="strong" style={{ flex: 1 }}>{person.alias}</Txt>
            <TextButton
              label="Desbloquear"
              onPress={() => {
                unblockPerson(person.id);
                setLast(person.alias);
              }}
            />
          </View>
        </View>
      ))}
      <View style={{ gap: spacing.xs, paddingVertical: spacing.sm }} accessibilityLiveRegion="polite">
        {last ? <Txt>{`Desbloqueaste a ${last}. Puede volver a aparecer en una propuesta.`}</Txt> : null}
        {people.length === 0 && !last ? <Txt color="sub">No bloqueaste a nadie.</Txt> : null}
        {people.length > 0 ? <Txt variant="small" color="sub">Desbloquear no reabre los planes que terminaron.</Txt> : null}
      </View>
    </Sheet>
  );
}

const kinds: Record<ReportTarget['kind'], string> = { person: 'Persona', message: 'Mensaje', plan: 'Plan', gig: 'Fecha' };

export function ReportsSheet({ visible, onClose }: Props) {
  const { reports } = useAppState();
  const now = useNow();
  return (
    <Sheet visible={visible} onClose={onClose} title="Mis reportes">
      {reports.map((report, i) => (
        <View key={report.id}>
          {i > 0 ? <Divider /> : null}
          <View accessible style={{ gap: 3, paddingVertical: spacing.md }}>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Txt variant="strong" style={{ flex: 1 }}>
                {reportCategories.find((c) => c.value === report.category)?.label ?? 'Otro motivo'}
              </Txt>
              <Txt variant="small" color="sub">{chatDay(report.at, now)}</Txt>
            </View>
            <Txt variant="small" color="sub">{`${kinds[report.target.kind]}: ${report.summary}`}</Txt>
            {report.text ? <Txt variant="small">{report.text}</Txt> : null}
            <Txt variant="smallStrong" color="sub">
              {report.status === 'queued' ? 'Pendiente de conexión' : 'Guardado en este teléfono'}
            </Txt>
          </View>
        </View>
      ))}
      <Txt variant="small" color="sub" style={{ paddingVertical: spacing.sm }}>
        {reports.length === 0 ? 'No hiciste reportes.' : 'En esta versión de prueba nadie los recibe ni los revisa.'}
      </Txt>
    </Sheet>
  );
}
