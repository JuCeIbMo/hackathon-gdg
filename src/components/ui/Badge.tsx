import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RibbonTail } from '@/components/ui/Ribbon';
import { onRibbon, theme } from '@/theme';

type Props = {
  label: string;
  /** Color de la cinta (o del texto si `soft`). */
  color?: string;
  /** Versión suave: fondo tenue + texto de color, sin cola. */
  soft?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** Compatibilidad: sobre fotos la cinta ya se lee sola. */
  onPhoto?: boolean;
};

const H = 24;

/** Etiqueta de estado como cinta corta con cola de golondrina («Perdida», «Encontrada»…). */
export function Badge({ label, color = theme.colors.primary, soft = false, icon }: Props) {
  if (soft) {
    return (
      <View style={[s.soft, { backgroundColor: `${color}1A` }]}>
        {icon && <Ionicons name={icon} size={13} color={color} />}
        <Text style={[s.text, { color }]}>{label}</Text>
      </View>
    );
  }
  const fg = onRibbon(color);
  return (
    <View style={s.wrap}>
      <View style={[s.body, { backgroundColor: color }]}>
        {icon && <Ionicons name={icon} size={13} color={fg} />}
        <Text style={[s.text, { color: fg }]}>{label}</Text>
      </View>
      <RibbonTail color={color} width={H} depth={8} dir="right" />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', alignSelf: 'flex-start' },
  body: { height: H, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 4 },
  soft: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, height: H, borderRadius: theme.radius.sm },
  text: { fontSize: theme.font.xs, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase' },
});
