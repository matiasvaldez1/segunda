import { View } from 'react-native';

import { Divider, OptionRow } from '@/components';
import { modes } from '@/data/catalog';
import type { Mode } from '@/data/types';

type Props = { value: Mode; onChange: (mode: Mode) => void; label?: string };

/** Grupo o una persona. Grupo va siempre primero. */
export function ModeOptions({ value, onChange, label = 'Con quién querés ir' }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      {modes.map((option, i) => (
        <View key={option.value}>
          {i > 0 ? <Divider /> : null}
          <OptionRow
            icon={option.value === 'group' ? 'group' : 'user'}
            label={option.label}
            hint={option.hint}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
            testID={`mode-${option.value}`}
          />
        </View>
      ))}
    </View>
  );
}
