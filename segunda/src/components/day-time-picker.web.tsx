import { createElement } from 'react';

import { isDayKey } from '@/lib/dates';
import { colors, fonts, spacing } from '@/theme';
import type { DayPickerProps, TimePickerProps } from './day-time-picker.types';

const text = { color: colors.ink, fontFamily: fonts.regular, fontSize: 16 };
const row = { display: 'flex', alignItems: 'center', gap: spacing.md, borderBottom: `1px solid ${colors.outline}` };
const style = { ...text, colorScheme: 'dark', background: 'transparent', border: 0, flex: 1, minWidth: 0, minHeight: 44, outlineOffset: -2 };

/** En iPhone un campo de fecha sin valor se ve en blanco: el nombre va siempre a la vista. */
const labelled = (label: string, props: object) =>
  createElement('label', { style: row }, createElement('span', { style: text }, label), createElement('input', { 'aria-label': label, style, ...props }));

type InputEvent = { target: { value: string } };

export function DayPicker({ value, min, max, onChange }: DayPickerProps) {
  return labelled('Otro día', {
    type: 'date', 'data-testid': 'day', min, max, value: value ?? '',
    onChange: (e: InputEvent) => {
      if (isDayKey(e.target.value)) onChange(e.target.value);
    },
  });
}

export function TimePicker({ value, onChange }: TimePickerProps) {
  return labelled('Otra hora', {
    type: 'time', 'data-testid': 'time', value,
    onChange: (e: InputEvent) => {
      if (/^\d{2}:\d{2}$/.test(e.target.value)) onChange(e.target.value);
    },
  });
}
