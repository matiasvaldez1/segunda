import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { Avatar, Divider, flyerHeight, GigImage, GigRow, IconButton, IconText, LineIcon, TextButton, Txt, type IconName } from '@/components';
import { ageLabel } from '@/data/catalog';
import type { Gig, Person } from '@/data/types';
import { formatDateTime } from '@/lib/dates';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useAppState } from '@/store';
import { colors, MAX_WIDTH, NARROW, spacing } from '@/theme';
import { affinityFacts } from './affinity';

export function GigTop({ gig, dimmed = false }: { gig: Gig; dimmed?: boolean }) {
  const { width } = useWindowDimensions();
  const flyer = flyerHeight(gig);
  const narrow = width < NARROW;
  // Un flyer recortado a lo ancho no se lee: va entero y al costado.
  if (flyer && flyer >= 1) {
    return (
      <View>
        <View style={{ flexDirection: narrow ? 'column' : 'row', gap: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.lg }}>
          <View style={{ opacity: dimmed ? 0.45 : 1 }}><GigImage gig={gig} size={112} /></View>
          <View style={{ flex: narrow ? undefined : 1, justifyContent: 'center', gap: spacing.sm }}>
            <Txt variant="title">{gig.name}</Txt>
            <IconText icon="calendar" text={formatDateTime(gig.startsAt)} />
            <IconText icon="pin" text={[gig.venue.name, gig.venue.area].filter(Boolean).join(' · ')} />
          </View>
        </View>
        <Divider />
      </View>
    );
  }
  return (
    <View>
      <View style={{ height: flyer ? Math.round(Math.min(width, MAX_WIDTH) * flyer) : 184, marginHorizontal: -spacing.lg, marginBottom: spacing.lg, opacity: dimmed ? 0.45 : 1 }}>
        <GigImage gig={gig} variant="hero" />
      </View>
      <Txt variant="display" style={{ marginBottom: spacing.md }}>{gig.name}</Txt>
      <View style={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
        <IconText icon="calendar" text={formatDateTime(gig.startsAt)} />
        <IconText icon="pin" text={[gig.venue.name, gig.venue.area].filter(Boolean).join(' · ')} />
      </View>
      <Divider />
    </View>
  );
}

/** Encabezado chico para cuando lo importante son las personas. */
export function GigLine({ gig }: { gig: Gig }) {
  return (
    <View>
      <GigRow
        gig={gig}
        status={null}
        detail={`${formatDateTime(gig.startsAt)}\n${gig.venue.name}`}
        accessibilityHint="Abre la fecha"
        onPress={() => openRoute(routes.fecha(gig.id))}
      />
      <Divider />
    </View>
  );
}

export function StatusText({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: spacing.sm, paddingVertical: spacing.lg }}>
      <Txt variant="title">{title}</Txt>
      {children ? <Txt color="sub">{children}</Txt> : null}
    </View>
  );
}

export function Notice({
  icon = 'info', title, message, action,
}: { icon?: IconName; title: string; message?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row', gap: spacing.md, marginHorizontal: -spacing.lg, paddingHorizontal: spacing.lg,
        paddingTop: spacing.md, paddingBottom: action ? spacing.xs : spacing.md, backgroundColor: colors.surface,
      }}
    >
      <LineIcon icon={icon} size={19} line={20} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="strong">{title}</Txt>
        {message ? <Txt variant="small" color="sub">{message}</Txt> : null}
        {action ? <TextButton label={action.label} color="green" onPress={action.onPress} /> : null}
      </View>
    </View>
  );
}

export function PersonRow({ person, gig, onOptions }: { person: Person; gig: Gig; onOptions: () => void }) {
  const { profile } = useAppState();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md }}>
      <Avatar id={person.avatarId} color={person.avatarColor} size={48} decorative />
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', minHeight: 44 }}>
          <View style={{ flex: 1 }}>
            <Txt variant="heading" accessibilityRole="none">{person.alias}</Txt>
            <Txt variant="small" color="sub">{ageLabel(person.ageRange)}</Txt>
          </View>
          <View style={{ marginRight: -11 }}>
            <IconButton icon="more" label={`Opciones para ${person.alias}`} color={colors.sub} onPress={onOptions} />
          </View>
        </View>
        {affinityFacts(person, profile, gig).map((fact) => <Txt key={fact} variant="small">{fact}</Txt>)}
      </View>
    </View>
  );
}

export function PeopleList({
  people, gig, onOptions,
}: { people: Person[]; gig: Gig; onOptions: (person: Person) => void }) {
  return people.map((person, i) => (
    <View key={person.id}>
      {i > 0 ? <Divider /> : null}
      <PersonRow person={person} gig={gig} onOptions={() => onOptions(person)} />
    </View>
  ));
}

export function SimulatedNote({ text = 'Prueba: estas personas no existen. Nadie te va a esperar en la puerta.' }: { text?: string }) {
  return <Txt variant="small" color="sub" testID="simulated-note" style={{ paddingBottom: spacing.md }}>{text}</Txt>;
}
