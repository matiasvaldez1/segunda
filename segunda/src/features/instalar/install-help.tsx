import { useState } from 'react';
import { View } from 'react-native';

import { Button, Divider, IconButton, ListRow, Sheet, TextButton, Txt } from '@/components';
import { useStore } from '@/store';
import { colors, radius, spacing } from '@/theme';
import { useInstall } from './install';
import { copyLink, pageLink } from './link';
import { chromeIntent, type InstallWay } from './way';

type Step = { text: string; hint?: string };

const steps: Record<InstallWay, Step[]> = {
  ios: [
    { text: 'Tocá Compartir', hint: 'Es el cuadrado con la flecha hacia arriba. Si no lo ves, tocá antes los tres puntos.' },
    { text: 'Elegí “Agregar a inicio”', hint: 'Puede estar más abajo en la lista. Si no aparece, abrí la página en Safari.' },
    { text: 'Tocá Agregar', hint: 'Si ves “Abrir como app web”, dejalo prendido.' },
  ],
  android: [
    { text: 'Abrí el menú del navegador', hint: 'Suelen ser los tres puntos.' },
    { text: 'Elegí “Instalar app” o “Agregar a la pantalla principal”', hint: 'Si no aparece, abrí la página en Chrome.' },
    { text: 'Confirmá' },
  ],
  'ios-embedded': [
    { text: 'Abrí el menú de esta ventana', hint: 'Suelen ser los tres puntos de arriba.' },
    { text: 'Elegí “Abrir en Safari” o “Abrir en el navegador”', hint: 'Si no está, copiá el enlace y pegalo en Safari.' },
    { text: 'Desde ahí, agregala al inicio' },
  ],
  'android-embedded': [
    { text: 'Abrila en Chrome', hint: 'Con el botón de abajo o desde el menú de esta ventana. Si no se abre, copiá el enlace y pegalo en Chrome.' },
    { text: 'Desde ahí, agregala al inicio' },
  ],
};

const offers: Record<InstallWay, { title: string; text: string }> = {
  ios: {
    title: 'Agregala al inicio antes de empezar',
    text: 'Se abre como una app. Conviene hacerlo antes de crear tu perfil, porque lo que cargues en esta página no pasa al ícono.',
  },
  android: { title: 'Agregala al inicio', text: 'Se abre como una app, sin las barras del navegador.' },
  'ios-embedded': {
    title: 'Mejor abrila en Safari',
    text: 'Estás dentro de otra app. En Safari la podés agregar al inicio, y lo que cargues acá no pasa.',
  },
  'android-embedded': {
    title: 'Mejor abrila en Chrome',
    text: 'Estás dentro de otra app. En Chrome la podés agregar al inicio, y lo que cargues acá no pasa.',
  },
};

const isEmbedded = (way: InstallWay) => way === 'ios-embedded' || way === 'android-embedded';

const isIos = (way: InstallWay) => way === 'ios' || way === 'ios-embedded';

function InstallSheet({ way, visible, onClose }: { way: InstallWay; visible: boolean; onClose: () => void }) {
  const hasProfile = useStore((s) => s.profile !== null);
  const [link, setLink] = useState<'copied' | 'manual' | null>(null);
  const embedded = isEmbedded(way);
  const note = embedded || way === 'ios'
    ? hasProfile
      ? 'Tu perfil y tus planes siguen acá. En la app del inicio empezás de nuevo.'
      : 'Creá tu perfil después, cuando la abras desde el ícono.'
    : null;
  const close = () => {
    setLink(null);
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={embedded ? `Abrir en ${isIos(way) ? 'Safari' : 'Chrome'}` : 'Agregar al inicio'}
      footer={
        <View style={{ gap: spacing.sm }}>
          {way === 'android-embedded' ? (
            <Button label="Abrir en Chrome" onPress={() => window.location.assign(chromeIntent(pageLink()))} />
          ) : null}
          {embedded ? (
            <Button
              label={link === 'copied' ? 'Enlace copiado' : 'Copiar enlace'}
              variant={way === 'ios-embedded' ? 'primary' : 'secondary'}
              onPress={() => void copyLink().then((copied) => setLink(copied ? 'copied' : 'manual'))}
            />
          ) : null}
          <Button label="Listo" variant="secondary" onPress={close} />
        </View>
      }
    >
      <View style={{ gap: spacing.lg }}>
        {steps[way].map(({ text, hint }, i) => (
          <View key={text} style={{ flexDirection: 'row', gap: spacing.md }}>
            <Txt variant="strong" color="sub" style={{ width: 18, fontVariant: ['tabular-nums'] }}>{`${i + 1}.`}</Txt>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="strong">{text}</Txt>
              {hint ? <Txt variant="small" color="sub">{hint}</Txt> : null}
            </View>
          </View>
        ))}
        {note ? <Txt variant="small" color="sub">{note}</Txt> : null}
        {link === 'manual' ? <Txt variant="small" selectable accessibilityLiveRegion="polite">{pageLink()}</Txt> : null}
      </View>
    </Sheet>
  );
}

/** Ayuda para agregarla al inicio, antes de crear el perfil. Cerrada una vez, no vuelve. */
export function InstallOffer() {
  const { way, offered, dismiss, prompt } = useInstall();
  const [open, setOpen] = useState(false);
  if (!way || !offered) return null;
  const { title, text } = offers[way];
  return (
    <View
      testID="install-offer"
      style={{ backgroundColor: colors.surface, borderRadius: radius.md, paddingLeft: spacing.md, paddingBottom: spacing.xs }}
    >
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, gap: spacing.xs, paddingTop: spacing.md }}>
          <Txt variant="strong">{title}</Txt>
          <Txt variant="small" color="sub">{text}</Txt>
        </View>
        <IconButton icon="close" label="Cerrar esta ayuda" size={17} color={colors.sub} onPress={dismiss} />
      </View>
      <View style={{ alignItems: 'flex-start' }}>
        <TextButton label={prompt ? 'Agregar' : 'Cómo se hace'} color="green" onPress={prompt ?? (() => setOpen(true))} />
      </View>
      <InstallSheet way={way} visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

/** La misma ayuda, siempre disponible en Perfil mientras no esté instalada. */
export function InstallRow() {
  const { way, prompt } = useInstall();
  const [open, setOpen] = useState(false);
  if (!way) return null;
  return (
    <>
      <ListRow title="Agregar al inicio" icon="plus" onPress={prompt ?? (() => setOpen(true))} />
      <Divider />
      <InstallSheet way={way} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}
