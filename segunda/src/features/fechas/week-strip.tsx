import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Choice, Divider, Icon, IconButton, OptionRow, Sheet, Txt } from '@/components';
import { dayParts, formatDayLong, type DayKey } from '@/lib/dates';
import { colors, MAX_WIDTH, NARROW, radius, spacing } from '@/theme';
import { weekMonths, type AgendaMonth } from './agenda';

type Props = {
  weeks: DayKey[][];
  selected: DayKey;
  /** Cantidad de fechas por día, con el filtro ya aplicado; null si todavía no se sabe */
  counts: Map<DayKey, number> | null;
  months: AgendaMonth[];
  onSelect: (key: DayKey) => void;
};

export function WeekStrip({ weeks, selected, counts, months, onSelect }: Props) {
  const width = Math.min(useWindowDimensions().width, MAX_WIDTH);
  const narrow = width < NARROW;
  const reduced = useReducedMotion();
  const list = useRef<FlatList<DayKey[]>>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(() => Math.max(0, weeks.findIndex((week) => week.includes(selected))));
  // La semana a la que va la tira mientras se desliza: otro toque cuenta desde ahí.
  const target = useRef<number | null>(null);
  const page = Math.min(position, weeks.length - 1);

  const selectedPage = weeks.findIndex((week) => week.includes(selected));

  const go = useCallback(
    (index: number) => list.current?.scrollToOffset({ offset: index * width, animated: !reduced }),
    [width, reduced],
  );

  useEffect(() => {
    if (selectedPage >= 0) go(selectedPage);
  }, [selectedPage, selected, go]);

  const renderWeek = useCallback(
    ({ item }: { item: DayKey[] }) => (
      <View style={{ width, flexDirection: 'row', paddingHorizontal: narrow ? spacing.xs : spacing.lg }}>
        {item.map((key) => (
          <Day key={key} day={key} count={counts ? counts.get(key) ?? 0 : null} selected={key === selected} narrow={narrow} onPress={onSelect} />
        ))}
      </View>
    ),
    [width, narrow, counts, selected, onSelect],
  );

  /** Las flechas llevan también la lista: al primer día con fechas de esa semana, o al primero si no hay. */
  const change = (step: 1 | -1) => {
    const index = Math.max(0, Math.min(weeks.length - 1, (target.current ?? page) + step));
    const week = weeks[index]!;
    target.current = index;
    go(index);
    onSelect(week.find((key) => counts?.get(key)) ?? week[0]!);
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: 6 }}>
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${weekMonths(weeks[page]!)}. Ir a otro mes`}
            disabled={months.length === 0}
            onPress={() => setOpen(true)}
            testID="month-picker"
            style={({ pressed }) => ({
              minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, opacity: pressed ? 0.6 : 1,
            })}
          >
            <Txt variant="strong">{weekMonths(weeks[page]!)}</Txt>
            <Icon name="calendar" size={16} color={colors.sub} />
          </Pressable>
        </View>
        <IconButton
          icon="back" size={17} label="Semana anterior" color={colors.sub}
          disabled={page === 0} onPress={() => change(-1)}
        />
        <IconButton
          icon="next" size={17} label="Semana siguiente" color={colors.sub}
          disabled={page === weeks.length - 1} onPress={() => change(1)}
        />
      </View>
      <FlatList
        key={width}
        ref={list}
        horizontal
        pagingEnabled
        data={weeks}
        keyExtractor={(week) => week[0]!}
        renderItem={renderWeek}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        initialScrollIndex={page}
        initialNumToRender={2}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScrollBeginDrag={() => { target.current = null; }}
        onScroll={(e) => {
          const index = Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width));
          if (index === target.current) target.current = null;
          setPosition(index);
        }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Elegir día"
        style={{ flexGrow: 0 }}
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Meses con fechas">
        {months.map((month, i) => (
          <View key={month.key}>
            {i > 0 ? <Divider /> : null}
            <OptionRow
              label={month.label}
              hint={month.count === 1 ? '1 fecha' : `${month.count} fechas`}
              selected={selected.startsWith(month.key)}
              onPress={() => {
                onSelect(month.first);
                setOpen(false);
              }}
            />
          </View>
        ))}
      </Sheet>
    </View>
  );
}

function Day({ day, count, selected, narrow, onPress }: {
  day: DayKey; count: number | null; selected: boolean; narrow: boolean; onPress: (key: DayKey) => void;
}) {
  const parts = dayParts(day);
  const amount = count === 0 ? 'sin fechas' : count === 1 ? '1 fecha' : `${count} fechas`;
  return (
    <Choice
      accessibilityLabel={count === null ? formatDayLong(day) : `${formatDayLong(day)}, ${amount}`}
      selected={selected}
      onPress={() => onPress(day)}
      testID={`day-${day}`}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 54,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: selected ? colors.green : 'transparent',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Txt variant="small" color={selected ? 'onGreen' : 'sub'} maxFontSizeMultiplier={1.3} style={{ fontSize: 12, lineHeight: 16 }}>
        {narrow ? parts.weekdayShort.charAt(0) : parts.weekdayShort}
      </Txt>
      <Txt
        variant="heading" accessibilityRole="none" maxFontSizeMultiplier={1.3}
        color={selected ? 'onGreen' : count === 0 ? 'outline' : 'ink'}
      >
        {parts.day}
      </Txt>
    </Choice>
  );
}
