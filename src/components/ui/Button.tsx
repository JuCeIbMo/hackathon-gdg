import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  busy?: boolean;
  disabled?: boolean;
  /** Ocupa todo el ancho (por defecto sí). */
  block?: boolean;
};

const BG: Record<Variant, string> = {
  primary: theme.colors.primary,
  secondary: theme.palette.primarySoft,
  outline: '#fff',
  danger: theme.palette.lostSoft,
  ghost: 'transparent',
};
const FG: Record<Variant, string> = {
  primary: '#fff',
  secondary: theme.palette.primaryDark,
  outline: theme.palette.ink,
  danger: theme.colors.lost,
  ghost: theme.palette.inkSoft,
};

/** Botón de acción. Variantes: primary (CTA naranja), secondary, outline, danger, ghost. */
export function Button({ label, onPress, variant = 'primary', icon, busy, disabled, block = true }: Props) {
  const off = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        s.btn,
        !block && s.inline,
        { backgroundColor: BG[variant] },
        variant === 'outline' && { borderWidth: 1.5, borderColor: theme.palette.line },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
        disabled && { opacity: 0.5 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={FG[variant]} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={FG[variant]} />}
          <Text style={[s.text, { color: FG[variant] }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 52, paddingHorizontal: 20, borderRadius: theme.radius.lg,
  },
  inline: { alignSelf: 'flex-start' },
  text: { fontSize: theme.font.md, fontWeight: '700' },
});
