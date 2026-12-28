import { router } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Divider, GigRow, Header, Screen, Txt } from '@/components';
import { formatDateTime } from '@/lib/dates';
import { goBack } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { ticketSite } from '@/lib/ticket-url';
import { selectGig, selectLineup, useNow, useStore } from '@/store';
import { spacing } from '@/theme';

export function Submitted({ gigId }: { gigId: string }) {
  const gig = useStore((s) => selectGig(s, gigId));
  const now = useNow();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Fecha pendiente');
  }, []);

  if (!gig) return <Screen header={<Header backIcon="close" />}>{null}</Screen>;
  // Si se corrigió desde la ficha, vuelve a esa en vez de abrirla otra vez.
  const open = () => router.dismissTo(routes.fecha(gig.id));
  const lineup = selectLineup(gig);
  const seeking = gig.alsoSeeking && gig.status === 'pending';

  return (
    <Screen header={<Header backIcon="close" />}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <Txt variant="display">Quedó pendiente</Txt>
          <Txt color="sub">Solo la ves vos. En esta versión no se comparte ni la revisa nadie.</Txt>
        </View>
        <Divider />
        <GigRow
          gig={gig}
          detail={`${gig.venue.name}\n${formatDateTime(gig.startsAt, now)}`}
          status={gig.status === 'pending' ? 'Pendiente' : undefined}
          statusColor="sub"
          onPress={open}
        />
        {lineup.length > 0 ? <Detail label="Tocan" value={lineup.join(', ')} /> : null}
        {gig.ticketUrl ? <Detail label="Entradas" value={ticketSite(gig.ticketUrl)} /> : null}
        <Divider />
        {seeking ? <Txt>Cuando haya revisión y se apruebe, empezás a buscar segunda. Tu alias no se muestra.</Txt> : null}
        {/* Fuera del pie: un doble toque en Enviar caería sobre estos botones. */}
        <View style={{ gap: spacing.sm, paddingTop: spacing.sm }}>
          <Button label="Ver la fecha" onPress={open} />
          <Button label="Listo" variant="secondary" onPress={goBack} />
        </View>
      </View>
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="small" color="sub">{label}</Txt>
      <Txt numberOfLines={3}>{value}</Txt>
    </View>
  );
}
