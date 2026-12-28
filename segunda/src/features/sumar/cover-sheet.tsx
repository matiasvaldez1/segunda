import { Image } from 'expo-image';
import { useRef, type ComponentRef } from 'react';
import { View, useWindowDimensions, type LayoutChangeEvent, type ScrollView } from 'react-native';

import { Choice, Icon, Sheet, Txt } from '@/components';
import { covers } from '@/components/covers';
import { coverOptions } from '@/data/covers';
import type { CoverId } from '@/data/types';
import { colors, radius, spacing } from '@/theme';

type Props = { visible: boolean; value: CoverId; onChange: (cover: CoverId) => void; onClose: () => void };

export function CoverSheet({ visible, value, onChange, onClose }: Props) {
  const columns = useWindowDimensions().fontScale > 1.4 ? 2 : 3;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const showSelected = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.y > 0) scroll.current?.scrollTo({ y: layout.y - layout.height, animated: false });
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Portada" scrollRef={scroll}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Portada"
        style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs }}
      >
        {coverOptions.map(({ value: id, label }) => {
          const selected = id === value;
          return (
            <Choice
              key={id}
              accessibilityLabel={label}
              selected={selected}
              onLayout={selected ? showSelected : undefined}
              onPress={() => {
                onChange(id);
                onClose();
              }}
              testID={`cover-${id}`}
              style={({ pressed }) => ({
                width: `${100 / columns}%`, minHeight: 44, paddingHorizontal: spacing.xs, paddingBottom: spacing.md, gap: spacing.xs,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View style={{ borderRadius: radius.md, borderWidth: 2, borderColor: selected ? colors.ink : 'transparent', padding: 2 }}>
                <Image source={covers[id]} contentFit="cover" style={{ width: '100%', aspectRatio: 1, borderRadius: radius.sm }} />
                {selected ? (
                  <View
                    style={{
                      position: 'absolute', right: 8, bottom: 8, width: 26, height: 26, borderRadius: 13,
                      alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink,
                    }}
                  >
                    <Icon name="check" size={16} color={colors.paper} />
                  </View>
                ) : null}
              </View>
              <Txt variant="smallStrong" color={selected ? 'ink' : 'sub'} style={{ paddingHorizontal: spacing.xs }}>{label}</Txt>
            </Choice>
          );
        })}
      </View>
    </Sheet>
  );
}
