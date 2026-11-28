import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ResolutionType } from '@/types';
import { theme } from '@/theme';

const OPTIONS: { value: ResolutionType; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'reunited_roquito', label: 'Volvió a casa gracias a Roquito', icon: 'heart' },
  { value: 'reunited_other', label: 'Volvió a casa por otro medio', icon: 'home' },
  { value: 'adopted', label: 'Fue adoptado', icon: 'paw' },
  { value: 'other', label: 'Otro', icon: 'ellipsis-horizontal' },
];

export function ResolveDialog({ onResolve }: { onResolve: (r: ResolutionType) => void }) {
  return (
    <View style={s.wrap}>
      <Text style={s.title}>Marcar como resuelta</Text>
      <Text style={s.hint}>¿Cómo terminó esta historia?</Text>
      {OPTIONS.map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="button"
          onPress={() => onResolve(o.value)}
          style={({ pressed }) => [s.option, pressed && { backgroundColor: '#FFF1E8' }]}
        >
          <Ionicons name={o.icon} size={20} color={theme.colors.primary} />
          <Text style={s.label}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontFamily: theme.fontFamily.display, fontSize: 20, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  hint: { fontSize: 14, color: theme.palette.inkSoft, marginBottom: 4 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12,
    borderWidth: 1, borderColor: theme.palette.line, backgroundColor: '#fff',
  },
  label: { flex: 1, fontSize: 15, fontWeight: '600', color: theme.palette.ink },
});
