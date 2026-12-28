import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

const paths = {
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  close: 'M5 5l14 14M19 5L5 19',
  check: 'M4 12.5l5.5 5.5L20 7',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h3',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3.5 2',
  save: 'M5 3h14v18l-7-5-7 5z',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM14 6v12',
  chat: 'M21 11a9 8 0 0 1-12 7.5L4 21l1-5a9 8 0 1 1 16-5Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  group: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20a7 6 0 0 1 14 0m1-16q6 4 0 8m1 3q4 1 4 5',
  photo: 'M3 3h18v18H3zM3 18l6-6 4 4 3-3 5 5M16 8h.1',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  flag: 'M5 21V4m0 0q4-2 7 0t7 0v10q-4 2-7 0t-7 0',
  block: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M5.7 5.7l12.6 12.6',
  send: 'M12 20V5m-7 7 7-7 7 7',
  filter: 'M4 7h16M7 12h10M10 17h4',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7.6v.1',
  warning: 'M12 4 2.5 20h19zM12 10v4.5M12 17.2v.1',
  offline: 'M3 3l18 18M5 12.5a10 10 0 0 1 4-2.6M2 9a15 15 0 0 1 4-2.6M11 6a15 15 0 0 1 11 3M15.5 10.6a10 10 0 0 1 3.5 1.9M8.5 16a5 5 0 0 1 7 0M12 19.5v.1',
  share: 'M12 15V3m-4 4 4-4 4 4M5 12v9h14v-9',
  leave: 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  shield: 'M12 3l8 3v6q0 6-8 9-8-3-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  settings: 'M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
} as const;

export type IconName = keyof typeof paths;

type Props = { name: IconName; size?: number; color?: string; filled?: boolean };

export function Icon({ name, size = 21, color = colors.ink, filled = false }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={name === 'more' ? 2.8 : 1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
    </Svg>
  );
}
