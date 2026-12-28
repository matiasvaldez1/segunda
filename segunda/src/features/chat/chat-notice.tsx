import { View } from 'react-native';

import { Txt } from '@/components';
import { spacing } from '@/theme';

const points = [
  {
    title: 'Qué se analiza',
    text: 'El texto de cada mensaje, para detectar algunas agresiones, amenazas y datos personales. No reconoce todo.',
  },
  {
    title: 'Para qué',
    text: 'Para avisarte antes de enviar algo que puede molestar, ocultar mensajes dudosos y retener amenazas.',
  },
  {
    title: 'En esta versión',
    text: 'El análisis es simulado y pasa en tu teléfono. Nadie revisa los mensajes y las otras personas también son simuladas.',
  },
  {
    title: 'Cuando funcione de verdad',
    text: 'El análisis va a necesitar leer los mensajes, así que el chat no va a tener cifrado de extremo a extremo.',
  },
  {
    title: 'Qué se guarda',
    text: 'El chat se archiva 24 horas después de la fecha y se borra a los 30 días.',
  },
];

export function ChatNotice() {
  return (
    <View style={{ gap: spacing.lg, paddingTop: spacing.md }}>
      <Txt variant="title">Antes de escribir</Txt>
      {points.map((point) => (
        <View key={point.title} style={{ gap: spacing.xs }}>
          <Txt variant="strong">{point.title}</Txt>
          <Txt color="sub">{point.text}</Txt>
        </View>
      ))}
    </View>
  );
}
