import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { theme } from '@/theme';
import type { FeedFilter } from '@/lib/feed';

const CHIPS: { value: FeedFilter['status']; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'adoption', label: 'Adopción' },
  { value: 'lost', label: 'Perdidas' },
  { value: 'found', label: 'Encontradas' },
  { value: 'resolved', label: 'Resueltas' },
];

type Props = { value: FeedFilter['status']; onChange: (v: FeedFilter['status']) => void };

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
            style={[s.chip, active && s.chipActive]}
          >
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  text: { fontSize: 14, fontWeight: '600', color: '#374151' },
  textActive: { color: '#fff' },
});
