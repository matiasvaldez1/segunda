import { View } from 'react-native';

import { Button, GigRow, Sheet, TextButton, Txt, useCloseThen } from '@/components';
import type { Gig } from '@/data/types';
import { formatDateTime } from '@/lib/dates';
import { openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { selectCanSearch, selectPlanForGig, useAppState, useNow } from '@/store';
import { spacing } from '@/theme';

type Props = {
  gig: Gig | null;
  visible: boolean;
  /** Mismo nombre, lugar y horario: no se puede cargar de nuevo */
  certain: boolean;
  onClose: () => void;
  onJoin: (gig: Gig) => void;
  onDistinct: () => void;
};

export function DuplicateSheet({ gig, visible, certain, onClose, onJoin, onDistinct }: Props) {
  const state = useAppState();
  const now = useNow();
  const { closeThen, onClosed } = useCloseThen(onClose);
  const cancelled = gig?.status === 'cancelled';
  const pending = gig?.status === 'pending';
  const canJoin = gig !== null && selectCanSearch(state, gig, now);
  const plan = gig && selectPlanForGig(state, gig.id);
  const view = () => closeThen(() => gig && openRoute(routes.fecha(gig.id)));

  const started = gig !== null && !cancelled && !pending && !canJoin;

  const message = cancelled
    ? 'Si se hace igual, o si es otra, podés enviarla.'
    : pending
      ? certain ? 'Ya la sumaste vos. Sigue pendiente.' : 'La sumaste vos y se parece a esta.'
      : started
        ? 'Ya empezó: no se puede buscar segunda.'
        : certain
        ? 'No hace falta sumarla: buscá segunda ahí.'
        : 'Coincide en el nombre, el lugar o la hora. Si es la misma, buscá segunda ahí.';

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={cancelled ? 'Esta fecha figura cancelada' : certain ? 'Esta fecha ya está cargada' : '¿Es esta misma fecha?'}
      onClosed={onClosed}
    >
      {gig ? (
        <View style={{ gap: spacing.sm }}>
          <Txt color="sub">{message}</Txt>
          <GigRow
            gig={gig}
            detail={`${gig.venue.name}\n${formatDateTime(gig.startsAt)}`}
            status={cancelled ? 'Se canceló' : pending ? 'Pendiente' : null}
            statusColor={cancelled ? 'danger' : 'sub'}
            onPress={view}
          />
          {canJoin ? (
            <Button
              label={plan ? 'Ver mi búsqueda' : 'Buscar segunda en esta'}
              onPress={() => closeThen(() => onJoin(gig))}
              testID="duplicate-join"
            />
          ) : (
            <Button label="Ver la fecha" onPress={view} testID="duplicate-open" />
          )}
          {certain ? null : (
            <Button
              label={cancelled ? 'Enviar igual' : 'Es otra fecha'}
              variant="secondary"
              onPress={() => closeThen(onDistinct)}
              testID="duplicate-distinct"
            />
          )}
          <View style={{ alignItems: 'center' }}>
            <TextButton label="Corregir mis datos" color="sub" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
