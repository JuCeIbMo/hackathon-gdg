import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Props = { icon?: React.ComponentProps<typeof Ionicons>['name']; title: string; hint?: string; children?: React.ReactNode };

export function EmptyState({ icon = 'paw-outline', title, hint, children }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.circle}>
        <Ionicons name={icon} size={36} color={theme.colors.primary} />
      </View>
      <Text style={s.title}>{title}</Text>
      {hint && <Text style={s.hint}>{hint}</Text>}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32, gap: 8 },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF1E8', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { fontFamily: theme.fontFamily.display, fontSize: 18, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, textAlign: 'center' },
  hint: { fontSize: 14, color: theme.palette.inkSoft, textAlign: 'center' },
});
