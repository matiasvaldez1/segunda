import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import type { Gig } from '@/data/types';
import { flyers } from '@/data/flyers.generated';
import { suggestCover } from '@/data/gigs';
import { formatHour } from '@/lib/dates';
import { flyerUri } from '@/lib/flyer-files';
import { useImageRetry } from '@/lib/image-retry';
import { hash } from '@/lib/text';
import { seekersLabel, useStore } from '@/store';
import { colors, NARROW, radius, spacing } from '@/theme';
import { covers } from './covers';
import { Icon } from './icon';
import { Txt } from './txt';

export type GigImageProps = { gig: Gig; variant?: 'thumb' | 'hero'; size?: number };

/** Los flyers son verticales: casi todos 4:5. */
const THUMB_RATIO = 1.25;

/** Más alto que esto, una captura o una historia taparía los datos de la fecha: se ve entera, con márgenes. */
const MAX_HEIGHT = 1.5;

/** Alto sobre ancho para mostrar entero el flyer o la imagen propia, o null si la fecha solo tiene portada. */
export function flyerHeight(gig: Gig): number | null {
  if (gig.image?.kind === 'uri') return gig.image.ratio ? Math.min(1 / gig.image.ratio, MAX_HEIGHT) : THUMB_RATIO;
  const flyer = gig.image?.kind === 'cover' ? flyers[gig.id] : undefined;
  return flyer ? 1 / flyer.ratio : null;
}

/** thumb: vertical, de `size` de ancho. hero: ocupa todo el contenedor. Es decorativa: el nombre va siempre en texto. */
export function GigImage({ gig, variant = 'thumb', size = 64 }: GigImageProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const { attempt, onFailed } = useImageRetry();
  const box = variant === 'thumb'
    ? { width: size, height: size * THUMB_RATIO, borderRadius: radius.sm, overflow: 'hidden' as const }
    : { width: '100%' as const, height: '100%' as const };
  const uri = gig.image?.kind === 'uri' && gig.image.uri !== failed ? gig.image.uri : null;
  const own = gig.image?.kind === 'uri' ? gig.image.cover : gig.image?.key;
  const flyer = gig.image?.kind === 'cover' ? flyers[gig.id]?.source : undefined;
  const cover = flyer ?? covers[own ?? suggestCover(gig.name, gig.artists, hash(gig.id))];
  return (
    <View style={box} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image
        key={attempt}
        source={uri ? { uri: flyerUri(uri) } : cover}
        contentFit={uri && variant === 'hero' ? 'contain' : 'cover'}
        onError={() => {
          setFailed(uri);
          onFailed();
        }}
        style={{ width: '100%', height: '100%', backgroundColor: colors.surface }}
      />
    </View>
  );
}

export type GigRowProps = {
  gig: Gig;
  onPress: () => void;
  /** Reemplaza "N buscan segunda", por ejemplo con el estado del plan */
  status?: string | null;
  statusColor?: 'green' | 'sub' | 'danger';
  /** Reemplaza "Sala · 20 h", por ejemplo para incluir el día */
  detail?: string;
  /** Ocupa el ancho de la pantalla con margen propio, para listas sin Screen padded */
  bleed?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function GigRow({ gig, onPress, status, statusColor = 'green', detail, bleed = false, accessibilityHint, testID }: GigRowProps) {
  const seekers = useStore((s) => seekersLabel(s, gig));
  const narrow = useWindowDimensions().width < NARROW;
  const line = status === undefined ? seekers : status;
  const where = detail ?? `${gig.venue.name} · ${formatHour(gig.startsAt)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityLabel={[gig.name, where, line].filter(Boolean).join('. ')}
      onPress={onPress}
      testID={testID ?? `gig-${gig.id}`}
      style={({ pressed }) => ({
        flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: narrow ? spacing.sm : spacing.md, paddingVertical: 10,
        paddingHorizontal: bleed ? spacing.lg : 0,
        backgroundColor: bleed && pressed ? colors.surface : 'transparent',
        opacity: pressed && !bleed ? 0.6 : 1,
      })}
    >
      <GigImage gig={gig} />
      <View style={{ flex: narrow ? undefined : 1, gap: 1 }}>
        <Txt variant="heading" numberOfLines={2} accessibilityRole="none">{gig.name}</Txt>
        <Txt variant="small" color="sub">{where}</Txt>
        {line ? <Txt variant="smallStrong" color={statusColor}>{line}</Txt> : null}
      </View>
      {narrow ? null : <Icon name="next" size={16} color={colors.sub} />}
    </Pressable>
  );
}
