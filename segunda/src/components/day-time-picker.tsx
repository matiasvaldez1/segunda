import DateTimePicker from '@react-native-community/datetimepicker';

import { dayKey, deviceDateToInstant, formatClock, instant, instantToDeviceDate } from '@/lib/dates';
import { colors } from '@/theme';
import type { DayPickerProps, TimePickerProps } from './day-time-picker.types';

const noon = (day: string) => instantToDeviceDate(instant(day, '12:00'));

/** Calendario del sistema (iOS). En Android el campo abre los diálogos nativos. */
export function DayPicker({ value, min, max, onChange }: DayPickerProps) {
  return (
    <DateTimePicker
      value={noon(value ?? min)}
      mode="date"
      display="inline"
      locale="es-AR"
      themeVariant="dark"
      accentColor={value ? colors.green : colors.outline}
      minimumDate={noon(min)}
      maximumDate={noon(max)}
      onValueChange={(_, date) => onChange(dayKey(deviceDateToInstant(date)))}
    />
  );
}

export function TimePicker({ value, onChange }: TimePickerProps) {
  return (
    <DateTimePicker
      value={instantToDeviceDate(instant('2026-01-01', value))}
      mode="time"
      display="spinner"
      locale="es-AR"
      themeVariant="dark"
      textColor={colors.ink}
      style={{ height: 130 }}
      onValueChange={(_, date) => onChange(formatClock(deviceDateToInstant(date)))}
    />
  );
}
