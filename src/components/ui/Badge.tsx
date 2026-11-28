import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Props = {
  label: string;
  /** Color de fondo (sólido) o del texto si `soft`. */
  color?: string;
  /** Versión suave: fondo tenue + texto de color. */
  soft?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  /** Para ponerlo sobre fotos: agrega un borde blanco sutil. */
  onPhoto?: boolean;
};

/** Etiqueta pequeña (estado, especie, "Verificado"). Texto siempre legible sobre el fondo. */
export function Badge({ label, color = theme.colors.primary, soft = false, icon, onPhoto = false }: Props) {
  const fg = soft ? color : '#fff';
  return (
    <View
      style={[
        s.badge,
        { backgroundColor: soft ? `${color}1F` : color },
        onPhoto && s.onPhoto,
      ]}
    >
      {icon && <Ionicons name={icon} size={12} color={fg} />}
      <Text style={[s.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill,
  },
  onPhoto: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.85)' },
  text: { fontSize: theme.font.xs, fontWeight: '700', letterSpacing: 0.2 },
});
