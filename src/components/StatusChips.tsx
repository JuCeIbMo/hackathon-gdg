import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';
import type { FeedFilter } from '@/lib/feed';

const CHIPS: { value: FeedFilter['status']; label: string; color: string }[] = [
  { value: 'all', label: 'Todos', color: theme.palette.ink },
  { value: 'adoption', label: 'Adopción', color: theme.colors.adoption },
  { value: 'lost', label: 'Perdidas', color: theme.colors.lost },
  { value: 'found', label: 'Encontradas', color: theme.colors.found },
  { value: 'resolved', label: 'Resueltas', color: theme.colors.resolved },
];

type Props = { value: FeedFilter['status']; onChange: (v: FeedFilter['status']) => void };

/** Filtro por estado. El chip activo toma el color del estado; los demás llevan un punto de color. */
export function StatusChips({ value, onChange }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {CHIPS.map((c) => {
        const active = c.value === value;
        return (
          <Pressable
            key={c.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(c.value)}
            style={[s.chip, active && { backgroundColor: c.color, borderColor: c.color }]}
          >
            {c.value !== 'all' && !active && <View style={[s.dot, { backgroundColor: c.color }]} />}
            <Text style={[s.text, active && s.textActive]}>{c.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 4 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40,
    paddingHorizontal: 14, borderRadius: theme.radius.pill,
    backgroundColor: 'transparent', borderWidth: 1.5, borderColor: theme.palette.line,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: theme.font.md, fontWeight: '600', color: theme.palette.inkSoft },
  textActive: { color: '#fff', fontWeight: '700' },
});
