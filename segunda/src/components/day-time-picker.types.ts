export type DayPickerProps = {
  /** null mientras no se eligió: el calendario igual marca un día, en gris */
  value: string | null;
  min: string;
  max: string;
  onChange: (day: string) => void;
};

export type TimePickerProps = { value: string; onChange: (time: string) => void };
