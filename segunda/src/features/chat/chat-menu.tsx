import { View } from 'react-native';

import { Avatar, Divider, Icon, ListRow, Sheet, Txt, useCloseThen } from '@/components';
import { ageLabel } from '@/data/catalog';
import type { Person } from '@/data/types';
import { colors, spacing } from '@/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  people: Person[];
  leaveLabel: string | null;
  onPerson: (person: Person) => void;
  onPlan: () => void;
  onSafety: () => void;
  onReport: () => void;
  onLeave: () => void;
};

export function ChatMenu({ visible, onClose, people, leaveLabel, onPerson, onPlan, onSafety, onReport, onLeave }: Props) {
  const { closeThen, onClosed } = useCloseThen(onClose);
  return (
    <Sheet visible={visible} onClose={onClose} onClosed={onClosed}>
      {people.length > 0 ? (
        <View style={{ paddingBottom: spacing.sm }}>
          <Txt variant="heading">{people.length > 1 ? 'Van con vos' : 'Va con vos'}</Txt>
          {people.map((person) => (
            <ListRow
              key={person.id}
              title={person.alias}
              subtitle={ageLabel(person.ageRange)}
              left={<Avatar id={person.avatarId} color={person.avatarColor} size={36} decorative />}
              right={<Icon name="more" size={18} color={colors.sub} />}
              accessibilityLabel={`${person.alias}. Reportar o bloquear`}
              onPress={() => closeThen(() => onPerson(person))}
            />
          ))}
        </View>
      ) : null}
      {people.length > 0 ? <Divider /> : null}
      <ListRow title="Ver el plan" icon="calendar" right={<View />} onPress={() => closeThen(onPlan)} />
      <ListRow title="Consejos de seguridad" icon="shield" right={<View />} onPress={() => closeThen(onSafety)} />
      <ListRow title="Reportar" icon="flag" right={<View />} onPress={() => closeThen(onReport)} />
      {leaveLabel ? <ListRow title={leaveLabel} icon="leave" destructive onPress={() => closeThen(onLeave)} /> : null}
    </Sheet>
  );
}
