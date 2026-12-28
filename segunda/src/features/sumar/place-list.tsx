import { useDeferredValue, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, Divider, Header, Icon, ListRow, Screen, TextField, Txt } from '@/components';
import { KeyboardDragArea } from '@/components/keyboard';
import { searchVenues, similarVenues } from '@/data/venues';
import type { Venue } from '@/data/types';
import { goBackOr, openRoute } from '@/lib/navigation';
import { routes } from '@/lib/routes';
import { useUnsaved } from '@/lib/unsaved';
import { useActions, useStore } from '@/store';
import { colors, spacing } from '@/theme';
import { fromVenue } from './place';

const back = () => goBackOr(routes.sumar);

/** Lista con búsqueda: tocar una sala la elige y vuelve. Lo que no está se marca en el mapa. */
export function PlaceList() {
  const saved = useStore((s) => s.draft.venue);
  const { updateDraft } = useActions();
  const [query, setQuery] = useState('');
  useUnsaved(query !== '');
  const text = useDeferredValue(query);
  const found = searchVenues(text);
  const missing = found.length === 0;
  const options = missing ? similarVenues(text) : found;
  const marked = saved && fromVenue(saved).kind === 'pin' ? saved : null;

  const row = (venue: Venue, onPress: () => void) => {
    const selected = venue.id === saved?.id;
    const where = `${venue.address} · ${venue.area}`;
    return (
      <ListRow
        title={venue.name}
        subtitle={where}
        right={selected ? <Icon name="check" size={18} color={colors.green} /> : <View />}
        accessibilityLabel={[venue.name, where, selected ? 'Elegido' : null].filter(Boolean).join('. ')}
        onPress={onPress}
        testID={`venue-${venue.id}`}
      />
    );
  };

  return (
    <Screen
      keyboard
      scroll={false}
      padded={false}
      header={
        <>
          <Header title="Elegir lugar" onBack={back} />
          <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
            <TextField
              label="Buscar lugar"
              placeholder="Nombre, calle o barrio"
              value={query}
              onChangeText={setQuery}
              autoFocus={!saved}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
              returnKeyType="search"
              maxLength={60}
            />
          </View>
        </>
      }
      footer={
        <Button label="No está en la lista" variant="secondary" onPress={() => openRoute(routes.sumarMapa(query.trim()))} testID="place-missing" />
      }
    >
      <KeyboardDragArea>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={process.env.EXPO_OS === 'web' ? 'none' : 'on-drag'}
          indicatorStyle="white"
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}
        >
          {marked && !query ? (
            <>
              {row(marked, () => openRoute(routes.sumarMapa()))}
              <Divider />
            </>
          ) : null}
          {missing ? (
            <Txt color="sub" accessibilityLiveRegion="polite" style={{ paddingVertical: spacing.md }}>
              {options.length > 0
                ? 'No encontramos ese nombre. ¿Es alguna de estas?'
                : 'No encontramos ese nombre. Tocá “No está en la lista” y marcalo en el mapa.'}
            </Txt>
          ) : null}
          {options.map((venue, i) => (
            <View key={venue.id}>
              {i > 0 ? <Divider /> : null}
              {row(venue, () => {
                updateDraft({ venue });
                back();
              })}
            </View>
          ))}
        </ScrollView>
      </KeyboardDragArea>
    </Screen>
  );
}
