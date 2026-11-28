import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'danger' | 'whatsapp' | 'ghost';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  busy?: boolean;
  disabled?: boolean;
};

const BG = { primary: theme.colors.primary, outline: '#fff', danger: '#fff', whatsapp: theme.colors.whatsapp, ghost: 'transparent' };
const FG = { primary: '#fff', outline: theme.palette.ink, danger: theme.colors.lost, whatsapp: '#fff', ghost: theme.palette.inkSoft };

/** Botón de P1 con la piel del rediseño (mismas medidas que ui/Button) + variante WhatsApp. */
export function Button({ label, onPress, variant = 'primary', icon, busy, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: BG[variant] },
        (variant === 'outline' || variant === 'danger') && { borderWidth: 2, borderColor: variant === 'danger' ? theme.colors.lost : theme.palette.ink },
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
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, borderRadius: theme.radius.lg, minHeight: 52 },
  text: { fontSize: theme.font.md, fontWeight: '700' },
});
