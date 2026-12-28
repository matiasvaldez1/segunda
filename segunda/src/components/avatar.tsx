import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { avatars, labelOf } from '@/data/catalog';
import type { AvatarId } from '@/data/types';

const bone = '#e9e6da';
const dark = '#1a1b18';

const art: Record<AvatarId, { bg: string; draw: ReactNode }> = {
  fantasma: {
    bg: '#55617a',
    draw: (
      <>
        <Path d="M16 53V29a16 16 0 0 1 32 0v24l-5.3-4.4L37.3 53 32 48.6 26.7 53l-5.4-4.4z" fill={bone} />
        <Ellipse cx="26.5" cy="29" rx="2.6" ry="3.8" fill={dark} />
        <Ellipse cx="37.5" cy="29" rx="2.6" ry="3.8" fill={dark} />
        <Ellipse cx="32" cy="38" rx="2.8" ry="3.4" fill={dark} />
      </>
    ),
  },
  casete: {
    bg: '#a4553f',
    draw: (
      <>
        <Rect x="10" y="18" width="44" height="29" rx="3.5" fill={bone} />
        <Rect x="14.5" y="22" width="35" height="16" rx="2" fill="#d3a94f" />
        <Rect x="20" y="25.5" width="24" height="9.5" rx="4.75" fill={dark} />
        <Circle cx="25" cy="30.25" r="2.7" fill={bone} />
        <Circle cx="39" cy="30.25" r="2.7" fill={bone} />
        <Path d="M19 47l2.5-6h21l2.5 6z" fill="#b9b5a6" />
        <Circle cx="27" cy="44.3" r="1.1" fill={dark} />
        <Circle cx="37" cy="44.3" r="1.1" fill={dark} />
      </>
    ),
  },
  gato: {
    bg: '#b98a3c',
    draw: (
      <>
        <Path d="M14 14l11 8q7-2 14 0l11-8q3 10 1 20-3 17-19 17T13 34q-2-10 1-20z" fill={dark} />
        <Path d="M17.5 19.5l5.5 4-5 5zM46.5 19.5l-5.5 4 5 5z" fill="#b06a68" />
        <Ellipse cx="24.5" cy="33.5" rx="4.3" ry="3.7" fill={bone} />
        <Ellipse cx="39.5" cy="33.5" rx="4.3" ry="3.7" fill={bone} />
        <Ellipse cx="24.5" cy="33.5" rx="1.2" ry="3.3" fill={dark} />
        <Ellipse cx="39.5" cy="33.5" rx="1.2" ry="3.3" fill={dark} />
        <Path d="M30 40h4l-2 2.4z" fill="#b06a68" />
        <Path d="M32 42.4v2.2m0 0q-2.5 2-4.5.4m4.5-.4q2.5 2 4.5.4M20 41l-9-1.5M20 43.5l-8 1.5M44 41l9-1.5M44 43.5l8 1.5" stroke={bone} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  ampli: {
    bg: '#6d7f72',
    draw: (
      <>
        <Path d="M25 13.5q7-3.5 14 0" stroke={dark} strokeWidth="3" strokeLinecap="round" fill="none" />
        <Rect x="13" y="15" width="38" height="36" rx="3.5" fill={dark} />
        <Rect x="16" y="18" width="32" height="7" rx="1.5" fill="#d3a94f" />
        <Circle cx="20.5" cy="21.5" r="1.6" fill={dark} />
        <Circle cx="26" cy="21.5" r="1.6" fill={dark} />
        <Circle cx="31.5" cy="21.5" r="1.6" fill={dark} />
        <Rect x="41" y="20" width="4" height="3" rx=".8" fill="#a4553f" />
        <Rect x="16" y="28" width="32" height="20" rx="1.5" fill="#77756b" />
        <Circle cx="32" cy="38" r="8.3" fill={dark} />
        <Circle cx="32" cy="38" r="5.6" stroke="#77756b" strokeWidth="1.1" fill="none" />
        <Circle cx="32" cy="38" r="2.4" fill={bone} />
        <Rect x="17" y="51" width="5" height="2.5" rx="1" fill={dark} />
        <Rect x="42" y="51" width="5" height="2.5" rx="1" fill={dark} />
      </>
    ),
  },
  polilla: {
    bg: '#474a57',
    draw: (
      <>
        <Path d="M30.5 27Q20 12 7 18q0 15 14 18-7 3-6 13 11 0 15.5-13zM33.5 27Q44 12 57 18q0 15-14 18 7 3 6 13-11 0-15.5-13z" fill={bone} />
        <Path d="M30.5 28Q22 18 12.5 20.5q2 8 11.5 11zM33.5 28Q42 18 51.5 20.5q-2 8-11.5 11z" fill="#c4a06f" />
        <Circle cx="20.5" cy="25" r="2.5" fill={dark} />
        <Circle cx="43.5" cy="25" r="2.5" fill={dark} />
        <Circle cx="22.5" cy="42" r="1.8" fill="#a4553f" />
        <Circle cx="41.5" cy="42" r="1.8" fill="#a4553f" />
        <Path d="M32 22q3.5 0 3.5 6T32 48q-3.5-14-3.5-20t3.5-6z" fill={dark} />
        <Path d="M31 23q-1-7-6-9m8 9q1-7 6-9" stroke={dark} strokeWidth="1.7" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  pulpo: {
    bg: '#35646b',
    draw: (
      <>
        <G stroke="#cf7f6e" strokeWidth="5" strokeLinecap="round" fill="none">
          <Path d="M22 36q-1 9-9 9-4-1-3-5" />
          <Path d="M27 39q0 11-7 13" />
          <Path d="M37 39q0 11 7 13" />
          <Path d="M42 36q1 9 9 9 4-1 3-5" />
          <Path d="M32 40v11" />
        </G>
        <Path d="M17 28a15 16 0 0 1 30 0q0 6-3 9-5 5-12 5t-12-5q-3-3-3-9z" fill="#cf7f6e" />
        <Circle cx="25.5" cy="30" r="4" fill={bone} />
        <Circle cx="38.5" cy="30" r="4" fill={bone} />
        <Rect x="22.5" y="29" width="6" height="2" rx="1" fill={dark} />
        <Rect x="35.5" y="29" width="6" height="2" rx="1" fill={dark} />
        <Circle cx="26" cy="19" r="1.5" fill="#a4553f" />
        <Circle cx="31" cy="16.5" r="1" fill="#a4553f" />
      </>
    ),
  },
  cactus: {
    bg: '#c38a63',
    draw: (
      <>
        <G stroke="#3f5a45" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d="M32 43V17" strokeWidth="12" />
          <Path d="M32 34H19v-9M32 30h13v-8" strokeWidth="6.5" />
        </G>
        <Path d="M32 15v22M28.5 18v18M35.5 18v18" stroke="#7f9a7d" strokeWidth="1" strokeLinecap="round" />
        <Circle cx="32" cy="11.5" r="3" fill="#e0b0a2" />
        <Path d="M20 41h24l-2.5 12h-19z" fill={bone} />
        <Rect x="18.5" y="39.5" width="27" height="4.5" rx="1.5" fill="#b9b5a6" />
      </>
    ),
  },
  hongo: {
    bg: '#3f5a45',
    draw: (
      <>
        <Path d="M26 32h12q-1 9 2 17-8 4-16 0 3-8 2-17z" fill={bone} />
        <Path d="M10 34Q11 13 32 13t22 21q-11 4-22 4t-22-4z" fill="#a4553f" />
        <Path d="M18 35.7q14 3.8 28 0-6 5-14 5t-14-5z" fill="#c9c4b2" />
        <Circle cx="23" cy="25" r="3.7" fill={bone} />
        <Circle cx="36" cy="20" r="2.9" fill={bone} />
        <Circle cx="43" cy="29" r="3.2" fill={bone} />
        <Circle cx="32" cy="30.5" r="2" fill={bone} />
      </>
    ),
  },
  radio: {
    bg: '#8f6f86',
    draw: (
      <>
        <Path d="M22 21L43 9" stroke={dark} strokeWidth="2" strokeLinecap="round" />
        <Circle cx="43.5" cy="9" r="2" fill={dark} />
        <Rect x="9" y="21" width="46" height="29" rx="4" fill={bone} />
        <Circle cx="22" cy="35.5" r="9" fill={dark} />
        <Path d="M16 32.5h12M15 35.5h14M16 38.5h12" stroke={bone} strokeWidth="1.2" strokeLinecap="round" />
        <Rect x="35" y="26" width="16" height="7" rx="1.5" fill="#d3a94f" />
        <Path d="M38 28.5v2m3-2v2m3-2v2m4-3.5v5" stroke={dark} strokeWidth="1.1" strokeLinecap="round" />
        <Circle cx="39" cy="41.5" r="3.5" fill="#77756b" />
        <Circle cx="47.5" cy="41.5" r="3.5" fill="#77756b" />
        <Rect x="14" y="50" width="5" height="2.5" rx="1" fill={dark} />
        <Rect x="45" y="50" width="5" height="2.5" rx="1" fill={dark} />
      </>
    ),
  },
  vinilo: {
    bg: '#c9c4b2',
    draw: (
      <>
        <Circle cx="32" cy="32" r="21.5" fill={dark} />
        <G stroke="#4a4b45" strokeWidth="1" fill="none">
          <Circle cx="32" cy="32" r="18" />
          <Circle cx="32" cy="32" r="14.5" />
          <Circle cx="32" cy="32" r="11.5" />
        </G>
        <Path d="M20 18.5a18 18 0 0 1 6-3.5M44 45.5a18 18 0 0 1-6 3.5" stroke="#96978c" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        <Circle cx="32" cy="32" r="8" fill="#a4553f" />
        <Circle cx="32" cy="32" r="1.8" fill={bone} />
      </>
    ),
  },
};

export type AvatarProps = {
  id: AvatarId;
  /** Reemplaza el fondo del avatar */
  color?: string;
  size?: number;
  /** true cuando el alias ya se lee al lado */
  decorative?: boolean;
};

export function Avatar({ id, color, size = 44, decorative = false }: AvatarProps) {
  const { bg, draw } = art[id];
  return (
    <View
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={decorative ? undefined : `Avatar ${labelOf(avatars, id)}`}
      aria-hidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? bg, overflow: 'hidden' }}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <G transform="translate(32 32) scale(0.84) translate(-32 -32)">{draw}</G>
      </Svg>
    </View>
  );
}
