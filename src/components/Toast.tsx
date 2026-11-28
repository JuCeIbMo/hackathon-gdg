import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '@/theme';

type Props = { message: string | null; onHide: () => void; tone?: 'error' | 'info'; durationMs?: number };

/** Aviso flotante simple; se oculta solo. */
export function Toast({ message, onHide, tone = 'info', durationMs = 5000 }: Props) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onHide, durationMs);
    return () => clearTimeout(t);
  }, [message, onHide, durationMs]);
  if (!message) return null;
  return (
    <Pressable
      accessibilityRole="alert"
      onPress={onHide}
      style={[s.toast, { backgroundColor: tone === 'error' ? '#991B1B' : theme.palette.ink }]}
    >
      <Text style={s.text}>{message}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  toast: { position: 'absolute', left: 16, right: 16, bottom: 24, maxWidth: 560, alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, zIndex: 50, elevation: 6 },
  text: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
