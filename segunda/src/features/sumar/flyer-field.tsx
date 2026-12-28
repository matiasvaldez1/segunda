import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Linking, View, useWindowDimensions } from 'react-native';

import { Button, TextButton, Txt } from '@/components';
import { covers } from '@/components/covers';
import { labelOf } from '@/data/catalog';
import { coverOptions } from '@/data/covers';
import type { CoverId } from '@/data/types';
import { flyerUri } from '@/lib/flyer-files';
import { colors, NARROW, radius, spacing } from '@/theme';
import { chooseImage } from './choose-image';
import { CoverSheet } from './cover-sheet';

type Props = {
  uri: string | null;
  onChange: (uri: string | null, ratio: number | null) => void;
  /** La que va si no hay imagen */
  cover: CoverId;
  onChangeCover: (cover: CoverId) => void;
};

type Problem = 'denied' | 'error' | 'missing';

const problems: Record<Problem, string> = {
  denied: 'Segunda no tiene acceso a tus fotos. Podés habilitarlo en Ajustes.',
  error: 'No pudimos abrir esa imagen. Probá con otra.',
  missing: 'La imagen ya no está en el teléfono. Elegí otra.',
};

const HINT = 'Opcional. Sin imagen, va esta portada.';

export function FlyerField({ uri, onChange, cover, onChangeCover }: Props) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [choosing, setChoosing] = useState(false);
  const picking = useRef(false);
  const { fontScale, width } = useWindowDimensions();
  const stacked = fontScale > 1.4 || width < NARROW;
  const row = stacked ? { gap: spacing.md } : { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' } as const;
  const side = stacked ? { alignItems: 'flex-start' } as const : { flex: 1, alignItems: 'flex-start' } as const;

  const pick = async () => {
    if (picking.current) return;
    picking.current = true;
    setBusy(true);
    setProblem(null);
    const choice = await chooseImage();
    picking.current = false;
    setBusy(false);
    if (choice.status === 'ok') onChange(choice.uri, choice.ratio);
    else if (choice.status !== 'cancelled') setProblem(choice.status);
  };

  const message = problem ? problems[problem] : null;

  return (
    <View style={{ gap: spacing.xs }}>
      {uri ? (
        <View style={row}>
          <Image
            source={{ uri: flyerUri(uri) }}
            contentFit="contain"
            accessible
            accessibilityRole="image"
            accessibilityLabel="Imagen de la fecha"
            onError={() => {
              setProblem('missing');
              onChange(null, null);
            }}
            style={{ width: 96, height: 120, borderRadius: radius.md, backgroundColor: colors.surface }}
          />
          <View style={side}>
            <TextButton label="Cambiar imagen" icon="photo" onPress={pick} disabled={busy} />
            <TextButton
              label="Quitar"
              icon="trash"
              color="sub"
              disabled={busy}
              onPress={() => {
                setProblem(null);
                onChange(null, null);
              }}
            />
          </View>
        </View>
      ) : (
        <View style={row}>
          <Image
            source={covers[cover]}
            contentFit="cover"
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Portada: ${labelOf(coverOptions, cover)}`}
            style={{ width: 96, height: 120, borderRadius: radius.md, backgroundColor: colors.surface }}
          />
          <View style={side}>
            <Button
              label="Subir foto o flyer"
              variant="secondary"
              accessibilityHint={message ?? HINT}
              loading={busy}
              onPress={pick}
              testID="flyer"
              style={{ alignSelf: 'stretch' }}
            />
            <TextButton label="Cambiar portada" icon="edit" disabled={busy} onPress={() => setChoosing(true)} testID="change-cover" />
            <Txt variant="small" color="sub">{HINT}</Txt>
          </View>
          <CoverSheet visible={choosing} value={cover} onChange={onChangeCover} onClose={() => setChoosing(false)} />
        </View>
      )}
      {message ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{message}</Txt> : null}
      {problem === 'denied' ? (
        <TextButton label="Abrir Ajustes" icon="settings" onPress={() => void Linking.openSettings()} />
      ) : null}
    </View>
  );
}
