import { Linking, View } from 'react-native';

import { Divider, Header, ListRow, Screen, Txt, useToast } from '@/components';
import { spacing } from '@/theme';

const sections = [
  {
    title: 'Antes de ir',
    items: [
      'Coordinen por el chat. No hace falta dar teléfono, redes ni dirección.',
      'Contale a alguien de confianza a dónde vas y a qué hora volvés.',
      'Definí tu vuelta antes de salir, sin depender de quien recién conocés.',
    ],
  },
  {
    title: 'Al encontrarse',
    items: [
      'Encuéntrense en la entrada de la sala o en un lugar con gente.',
      'Llevá tu propia entrada. No adelantes plata.',
      'No dejes tu vaso ni tus cosas al cuidado de otra persona.',
      'Te podés ir cuando quieras, sin dar explicaciones.',
    ],
  },
  {
    title: 'Si algo no va',
    items: [
      'En el show, pedí ayuda al personal de la sala.',
      'Bloquear corta el contacto en el momento. No le avisamos a la otra persona.',
      'Reportar es aparte. Podés hacerlo desde el chat o el plan, también después de salir o bloquear.',
      'Para señalar un mensaje, mantenelo apretado.',
    ],
  },
];

const numbers = [
  { number: '911', label: 'Emergencias' },
  { number: '107', label: 'SAME, ambulancias en CABA' },
];

export default function SeguridadScreen() {
  const toast = useToast();
  return (
    <Screen header={<Header title="Seguridad" />}>
      {sections.map((section) => (
        <View key={section.title} style={{ paddingTop: spacing.lg, gap: spacing.md }}>
          <Txt variant="heading">{section.title}</Txt>
          {section.items.map((item) => <Txt key={item} color="sub">{item}</Txt>)}
        </View>
      ))}
      <View style={{ paddingTop: spacing.xl }}>
        <Txt variant="heading">Si estás en peligro</Txt>
        {numbers.map(({ number, label }, i) => (
          <View key={number}>
            {i > 0 ? <Divider /> : null}
            <ListRow
              title={number}
              subtitle={label}
              accessibilityLabel={`Llamar al ${number}. ${label}`}
              right={<Txt variant="strong" color="green">Llamar</Txt>}
              onPress={() => {
                Linking.openURL(`tel:${number}`).catch(() => toast(`Marcá ${number} desde un teléfono.`));
              }}
            />
          </View>
        ))}
        <Txt variant="small" color="sub" style={{ paddingTop: spacing.md }}>
          Segunda no atiende emergencias. En esta versión de prueba tampoco hay nadie revisando reportes.
        </Txt>
      </View>
    </Screen>
  );
}
