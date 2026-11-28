import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RibbonTail } from '@/components/ui/Ribbon';
import { onRibbon, theme } from '@/theme';
import type { FeedFilter } from '@/lib/feed';

type Status = FeedFilter['status'];

const RIBBONS: { value: Status; label: string; color: string }[] = [
  { value: 'all', label: 'Todas', color: theme.palette.ink },
  { value: 'lost', label: 'Perdidas', color: theme.colors.lost },
  { value: 'found', label: 'Encontradas', color: theme.colors.found },
  { value: 'adoption', label: 'Adopción', color: theme.colors.adoption },
  { value: 'resolved', label: 'En casa', color: theme.colors.resolved },
];

type Props = {
  value: Status;
  onChange: (v: Status) => void;
  /** Cantidad por estado; si llega, cada cinta muestra su número. */
  counts?: Partial<Record<Status, number>>;
  /** Cintas más cortas (para hojas y espacios chicos). */
  compact?: boolean;
};

const W = 106;

/**
 * Filtro por estado como cintas que cuelgan (las cintas de San Roque).
 * La activa cuelga más larga y a color pleno; las demás, cortas, blancas y con el borde de su color.
 */
export function StatusChips({ value, onChange, counts, compact = false }: Props) {
  const short = compact ? 36 : counts ? 54 : 44;
  const long = short + (compact ? 8 : 16);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row} style={s.scroll}>
      {RIBBONS.map((r) => {
        const active = r.value === value;
        const n = counts?.[r.value];
        const fg = active ? onRibbon(r.color) : theme.palette.ink;
        return (
          <Pressable
            key={r.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={n !== undefined ? `${r.label}: ${n}` : r.label}
            onPress={() => onChange(r.value)}
            style={({ pressed }) => [s.item, pressed && { transform: [{ translateY: 2 }] }]}
          >
            <View
              style={[
                s.body,
                compact && s.bodyCompact,
                { height: active ? long : short },
                active ? { backgroundColor: r.color } : [s.idle, { borderColor: r.color }],
              ]}
            >
              {n !== undefined && <Text style={[s.count, { color: active ? fg : r.color }]}>{n}</Text>}
              <Text style={[s.label, { color: fg }]} numberOfLines={1}>{r.label}</Text>
            </View>
            <RibbonTail color={r.color} width={W} depth={active ? 12 : 8} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: 6, paddingHorizontal: 16, alignItems: 'flex-start' },
  item: { width: W },
  body: { width: W, paddingHorizontal: 9, paddingTop: 7 },
  bodyCompact: { justifyContent: 'center', paddingTop: 0 },
  idle: { backgroundColor: '#fff', borderLeftWidth: 2, borderRightWidth: 2 },
  count: { fontFamily: theme.fontFamily.display, fontSize: 22, lineHeight: 24, fontWeight: '800', letterSpacing: -0.5 },
  label: { fontSize: theme.font.sm, fontWeight: '700' },
});
