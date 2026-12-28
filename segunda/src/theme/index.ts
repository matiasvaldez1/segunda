import type { TextStyle } from 'react-native';

export const colors = {
  paper: '#101110',
  ink: '#f6f6f1',
  sub: '#acafa9',
  line: '#30322e',
  /** Bordes de controles y separadores finos, donde line no llega a verse */
  lineStrong: '#454841',
  outline: '#7b7e77',
  placeholder: '#8b8e87',
  surface: '#1b1d19',
  pressed: '#262923',
  green: '#c4f276',
  greenPressed: '#b3df68',
  onGreen: '#11150b',
  danger: '#f39a88',
  dangerLine: '#8a5a52',
  scrim: 'rgba(0,0,0,0.66)',
  overImage: 'rgba(16,17,16,0.72)',
} as const;

export type ColorName = keyof typeof colors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 18, xl: 24, xxl: 36 } as const;
export const radius = { sm: 6, md: 10, lg: 13, sheet: 18, full: 999 } as const;
export const MAX_WIDTH = 640;
/** Por debajo, un teléfono con mucho zoom: lo que va al costado pasa abajo. */
export const NARROW = 300;

// Una familia por peso: Android no resuelve fontWeight sobre fuentes cargadas en runtime.
export const fonts = {
  regular: 'DMSans-Regular',
  medium: 'DMSans-Medium',
  semibold: 'DMSans-SemiBold',
  bold: 'DMSans-Bold',
} as const;

export const typography = {
  display: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 35, letterSpacing: -1.4 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 28, letterSpacing: -0.8 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.35 },
  strong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.25 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, letterSpacing: -0.2 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  smallStrong: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  caption: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0 },
} as const satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
