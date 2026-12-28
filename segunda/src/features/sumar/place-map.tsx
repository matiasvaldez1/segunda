import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Divider, Header, ListRow, Screen, TextField, Txt, useConfirm, VenueMap } from '@/components';
import { KeyboardScroll } from '@/components/keyboard';
import { venuesForPin, venues } from '@/data/venues';
import { goBackOr } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useUnsaved } from '@/lib/unsaved';
import { useActions, useStore } from '@/store';
import { spacing } from '@/theme';
import { fromVenue, HOME_ERROR, maybeHome, movePin, toVenue, validatePlace, type PlaceErrors, type Selection } from './place';
import { useKeyboardOpen } from './use-keyboard-open';

const web = process.env.EXPO_OS === 'web';
const TYPING_MAP = 160;
const LOW_SCREEN = 430;
const FOOTER = 75;

// En web, height ya descuenta el teclado: si el mapa no entra con su atribución a la vista, se esconde mientras se escribe.
const typingMap = (height: number) =>
  web ? { height: height - 300 >= 120 ? Math.min(TYPING_MAP, height - 300) : 0, minHeight: 0 } : { height: TYPING_MAP };

/** Para un lugar que no está en la lista: marcarlo en el mapa y ponerle nombre. */
export function PlaceMap() {
  const { nombre = '' } = useLocalSearchParams<'/sumar/mapa', { nombre?: string }>();
  const saved = useStore((s) => s.draft.venue);
  const { updateDraft } = useActions();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardOpen();
  const [selection, setSelection] = useState<Selection>(() => {
    const current = fromVenue(saved);
    return current.kind === 'pin' && !nombre ? current : { kind: 'none' };
  });
  const [opened] = useState(selection);
  const [touched, setTouched] = useState<Partial<Record<keyof PlaceErrors, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [mapDown, setMapDown] = useState(false);

  const [privateName, setPrivateName] = useState<string | null>(null);
  const confirm = useConfirm();
  useUnsaved(selection !== opened);

  const errors = validatePlace(selection);
  if (selection.kind === 'pin' && selection.name.trim() === privateName) errors.name = HOME_ERROR;
  const known = selection.kind === 'pin' ? venuesForPin(selection.pin, selection.name) : [];
  const shown = (field: keyof PlaceErrors) => (attempted || touched[field] ? errors[field] ?? null : null);
  const point =
    selection.kind === 'venue' ? selection.venue : selection.kind === 'pin' ? selection.pin : null;
  const pinError = selection.kind === 'pin' ? errors.pin : null;

  const toList = () => goBackOr(routes.sumarLugar);
  const stuck = mapDown && (selection.kind === 'none' || Boolean(errors.pin));
  // Con el teléfono acostado el pie taparía los campos: el botón va al final de ellos.
  const low = web && !keyboard && height < LOW_SCREEN;
  const hasFields = selection.kind === 'pin' && !stuck;
  const roomy = !keyboard && !hasFields;
  const mapSize = keyboard ? typingMap(height) : hasFields ? { height: Math.min(320, Math.round(height * 0.36)) } : { flex: 1 };

  const hint = () => {
    if (stuck) return 'Sin el mapa no se puede marcar un lugar nuevo. Podés elegir una sala de la lista. Tu borrador queda guardado.';
    if (pinError) return pinError;
    if (selection.kind === 'venue') return `Elegiste ${selection.venue.name}.`;
    if (selection.kind === 'none') return 'Tocá el mapa donde queda. Solo lugares abiertos al público, no casas.';
    return mapDown
      ? 'El punto queda donde lo marcaste.'
      : 'Tocá otro punto para mover el pin. Solo lugares abiertos al público.';
  };

  const select = (next: Selection) => {
    setAttempted(false);
    if (next.kind !== 'pin' || selection.kind !== 'pin') setTouched({});
    setSelection(next);
  };

  const use = async () => {
    const venue = toVenue(selection);
    if (!venue || Object.keys(errors).length > 0) {
      setAttempted(true);
      return;
    }
    if (maybeHome(selection)) {
      const open = await confirm({
        title: '¿Es un lugar abierto al público?',
        message: `“${venue.name}” puede ser una casa particular, y esas no se pueden sumar.`,
        confirmLabel: 'Sí, está abierto al público',
        cancelLabel: 'No, es una casa',
      });
      if (!open) {
        setPrivateName(venue.name);
        setAttempted(true);
        return;
      }
    }
    updateDraft({ venue });
    router.dismissTo(routes.sumar);
  };

  const action = stuck ? (
    <Button label="Volver a la lista" onPress={toList} testID="back-to-list" />
  ) : (
    <Button label="Usar este lugar" onPress={() => void use()} disabled={selection.kind === 'none'} testID="use-place" />
  );

  return (
    <Screen
      keyboard="footer"
      scroll={false}
      padded={false}
      header={<Header title="Marcar en el mapa" onBack={toList} />}
      footer={low ? undefined : action}
    >
      <VenueMap
        venues={venues}
        selected={point}
        onSelectVenue={(venue) => select({ kind: 'venue', venue })}
        onPick={(pin) => select(movePin(selection, pin, nombre))}
        onAvailable={(available) => setMapDown(!available)}
        style={mapSize}
      />
      <KeyboardScroll
        footerHeight={FOOTER}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        indicatorStyle="white"
        style={roomy ? { flexGrow: 0 } : { flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.lg,
          paddingBottom: spacing.lg + (low ? insets.bottom : 0),
          gap: spacing.sm,
        }}
      >
        <Txt
          variant="small"
          color={pinError && !stuck ? 'danger' : selection.kind === 'venue' ? 'ink' : 'sub'}
          accessibilityLiveRegion="polite"
        >
          {hint()}
        </Txt>
        {selection.kind === 'pin' && hasFields ? (
          <View style={{ gap: spacing.xl, paddingTop: spacing.sm }}>
            {known.length > 0 ? (
              <View>
                {known.map((venue, i) => (
                  <View key={venue.id}>
                    {i > 0 ? <Divider /> : null}
                    <ListRow
                      title={`¿Es ${venue.name}?`}
                      subtitle={`${venue.address} · ${venue.area}`}
                      onPress={() => select({ kind: 'venue', venue })}
                      testID={`known-${venue.id}`}
                    />
                  </View>
                ))}
              </View>
            ) : null}
            <TextField
              label="Nombre del lugar"
              placeholder="Sala, bar o centro cultural"
              value={selection.name}
              maxLength={60}
              returnKeyType="done"
              error={shown('name')}
              onChangeText={(name) => setSelection({ ...selection, name })}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            />
            <TextField
              label="Dirección (opcional)"
              placeholder="Calle y altura"
              value={selection.address}
              maxLength={80}
              returnKeyType="done"
              error={shown('address')}
              onChangeText={(address) => setSelection({ ...selection, address })}
              onBlur={() => setTouched((t) => ({ ...t, address: true }))}
            />
          </View>
        ) : null}
        {low ? <View style={{ paddingTop: spacing.sm }}>{action}</View> : null}
      </KeyboardScroll>
    </Screen>
  );
}
