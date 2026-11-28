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

const BG = { primary: theme.colors.primary, outline: '#fff', danger: '#fff', whatsapp: '#25D366', ghost: 'transparent' };
const FG = { primary: '#fff', outline: '#111827', danger: theme.colors.lost, whatsapp: '#fff', ghost: '#6B7280' };

export function Button({ label, onPress, variant = 'primary', icon, busy, disabled }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy || disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: BG[variant] },
        (variant === 'outline' || variant === 'danger') && { borderWidth: 1, borderColor: variant === 'danger' ? '#FCA5A5' : '#E5E7EB' },
        (pressed || disabled) && { opacity: 0.75 },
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
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, minHeight: 50 },
  text: { fontSize: 15, fontWeight: '700' },
});
