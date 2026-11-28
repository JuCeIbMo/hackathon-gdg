import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Tone = 'info' | 'success' | 'error';
type Props = { message: string | null; onHide: () => void; tone?: Tone; durationMs?: number };

const CFG: Record<Tone, { bg: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  info: { bg: theme.palette.ink, icon: 'information-circle' },
  success: { bg: '#15803D', icon: 'checkmark-circle' },
  error: { bg: '#B91C1C', icon: 'alert-circle' },
};

/** Aviso flotante abajo. Tonos: info, success, error. Se oculta solo o al tocarlo. */
export function Toast({ message, onHide, tone = 'info', durationMs = 4000 }: Props) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onHide, durationMs);
    return () => clearTimeout(t);
  }, [message, onHide, durationMs]);
  if (!message) return null;
  const { bg, icon } = CFG[tone];
  return (
    <Pressable accessibilityRole="alert" onPress={onHide} style={[s.toast, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={20} color="#fff" />
      <Text style={s.text}>{message}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  toast: {
    position: 'absolute', left: 16, right: 16, bottom: 24, maxWidth: 560, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 14, paddingHorizontal: 16, borderRadius: theme.radius.lg, zIndex: 50, ...theme.shadow.card,
  },
  text: { flex: 1, color: '#fff', fontSize: theme.font.md, fontWeight: '600' },
});
