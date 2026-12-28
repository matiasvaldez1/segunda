import { useState } from 'react';
import { View } from 'react-native';

import { Divider, IconButton, OptionRow, Sheet, TextButton } from '@/components';
import { genres, labelOf } from '@/data/catalog';
import type { GenreId } from '@/data/types';
import { colors } from '@/theme';

type Props = { value: GenreId | null; counts: Map<GenreId, number>; onChange: (value: GenreId | null) => void };

const amount = (count: number) => (count === 0 ? 'sin fechas' : count === 1 ? '1 fecha' : `${count} fechas`);

export function GenreFilter({ value, counts, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (next: GenreId | null) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <TextButton
        icon="filter"
        label={value ? labelOf(genres, value) : 'Género musical'}
        accessibilityLabel={`Género musical: ${value ? labelOf(genres, value) : 'todos'}`}
        color={value ? 'green' : 'sub'}
        onPress={() => setOpen(true)}
        testID="genre-filter"
      />
      {value ? <IconButton icon="close" size={15} label="Quitar filtro" color={colors.sub} onPress={() => onChange(null)} /> : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title="Género musical">
        <View accessibilityRole="radiogroup" accessibilityLabel="Género musical">
          <OptionRow label="Todos" selected={value === null} onPress={() => pick(null)} />
          {genres.map((genre) => (
            <View key={genre.value}>
              <Divider />
              <OptionRow
                label={`${genre.label} · ${amount(counts.get(genre.value) ?? 0)}`}
                selected={value === genre.value} onPress={() => pick(genre.value)}
              />
            </View>
          ))}
        </View>
      </Sheet>
    </View>
  );
}
