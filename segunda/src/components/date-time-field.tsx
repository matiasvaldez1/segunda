import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useRef, useState, type ComponentRef } from 'react';
import { View, type ScrollView } from 'react-native';

import {
  addDays, dayKey, dayParts, deviceDateToInstant, formatClock, formatDateTime, formatDayLong, formatHour, instant, instantToDeviceDate, nextEvening,
} from '@/lib/dates';
import { spacing } from '@/theme';
import { Button } from './button';
import { DayPicker, TimePicker } from './day-time-picker';
import { FieldButton } from './field-button';
import { Chip } from './rows';
import { Sheet } from './sheet';
import { Txt } from './txt';

export type DateTimeFieldProps = {
  label: string;
  value: number | null;
  onChange: (at: number) => void;
  min: number;
  max: number;
  error?: string | null;
};

const TIMES = ['19:00', '20:00', '20:30', '21:00', '22:00', '23:00'];

/** Trabaja con instantes en ms. Lo que se elige se interpreta como hora de Buenos Aires. */
export function DateTimeField({ label, value, onChange, min, max, error }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);

  const start = () => {
    if (process.env.EXPO_OS !== 'android') {
      setOpened((n) => n + 1);
      setOpen(true);
      return;
    }
    // Un valor fuera de rango se vería distinto en el selector y en lo que se guarda.
    const initial = instantToDeviceDate(value && value > min && value <= max ? value : nextEvening(min));
    DateTimePickerAndroid.open({
      value: initial,
      mode: 'date',
      minimumDate: instantToDeviceDate(min),
      maximumDate: instantToDeviceDate(max),
      onValueChange: (_, day) =>
        DateTimePickerAndroid.open({
          value: new Date(day.getFullYear(), day.getMonth(), day.getDate(), initial.getHours(), initial.getMinutes()),
          mode: 'time',
          is24Hour: true,
          onValueChange: (__, time) =>
            onChange(
              deviceDateToInstant(
                new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes()),
              ),
            ),
        }),
    });
  };

  return (
    <>
      <FieldButton
        label={label}
        value={value ? formatDateTime(value, min) : null}
        placeholder="Elegir día y hora"
        icon="calendar"
        error={error}
        onPress={start}
        testID="date-time"
      />
      {process.env.EXPO_OS !== 'android' ? (
        <Choice
          key={opened}
          label={label}
          visible={open}
          onClose={() => setOpen(false)}
          value={value}
          min={min}
          max={max}
          onChange={(at) => {
            onChange(at);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

/** Nada queda elegido de entrada: el botón dice qué falta y después muestra el día y la hora completos. */
type ChoiceProps = Omit<DateTimeFieldProps, 'error'> & { visible: boolean; onClose: () => void };

function Choice({ label, value, min, max, onChange, visible, onClose }: ChoiceProps) {
  const usable = value && value > min && value <= max ? value : null;
  const today = dayKey(min);
  const [day, setDay] = useState(usable ? dayKey(usable) : null);
  const [time, setTime] = useState(usable ? formatClock(usable) : null);
  const [other, setOther] = useState(time !== null && !TIMES.includes(time));
  // El calendario y la rueda no entran juntos en un iPhone.
  const [folded, setFolded] = useState(other);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const reveal = useRef(false);

  const at = day && time ? instant(day, time) : null;
  const problem = !day ? 'Elegí el día'
    : !time ? 'Elegí la hora'
      : at! <= min ? 'Ese horario ya pasó'
        : at! > max ? 'Elegí dentro de los próximos 12 meses' : null;
  const night = day && time && time < '06:00' ? `Es la noche del ${name(addDays(day, -1))} al ${name(day)}.` : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={label}
      scrollRef={scroll}
      footer={
        <Button
          label={problem ?? formatDateTime(at!, min)}
          accessibilityHint={problem ? undefined : 'Usa este día y hora'}
          disabled={problem !== null}
          onPress={() => at && onChange(at)}
          testID="use-date-time"
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {folded && day ? (
          <FieldButton label="Día" icon="calendar" placeholder="" value={formatDayLong(day, min)} onPress={() => setFolded(false)} testID="change-day" />
        ) : (
          <>
            <Row label="Día">
              <Chip role="radio" label="Hoy" selected={day === today} onPress={() => setDay(today)} />
              <Chip role="radio" label="Mañana" selected={day === addDays(today, 1)} onPress={() => setDay(addDays(today, 1))} />
            </Row>
            <DayPicker value={day} min={today} max={dayKey(max)} onChange={setDay} />
          </>
        )}
        <Row label="Hora">
          {TIMES.map((option) => (
            <Chip
              key={option}
              role="radio"
              label={formatHour(instant(today, option))}
              selected={!other && time === option}
              onPress={() => {
                setOther(false);
                setTime(option);
              }}
            />
          ))}
          <Chip
            role="radio"
            label="Otra"
            selected={other}
            onPress={() => {
              setOther(true);
              setTime(time ?? '21:00');
              setFolded(day !== null);
              reveal.current = !other;
            }}
          />
        </Row>
        {other && time ? (
          <View
            onLayout={() => {
              if (reveal.current) scroll.current?.scrollToEnd({ animated: true });
              reveal.current = false;
            }}
          >
            <TimePicker value={time} onChange={setTime} />
          </View>
        ) : null}
        {night ? <Txt variant="small" color="sub" accessibilityLiveRegion="polite">{night}</Txt> : null}
      </View>
    </Sheet>
  );
}

const name = (day: string) => {
  const parts = dayParts(day);
  return `${parts.weekday.toLowerCase()} ${parts.day}`;
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Txt variant="strong">{label}</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {children}
      </View>
    </View>
  );
}
