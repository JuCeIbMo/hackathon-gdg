import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listPetCards } from '@/api/pets';
import { PetCard } from '@/components/PetCard';
import { NotificationBell } from '@/components/NotificationBell';
import { StatusChips } from '@/components/StatusChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { PetCardSkeleton } from '@/components/ui/Skeleton';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { TARIJA_CENTER } from '@/lib/constants';
import { distanceKm, formatDistance } from '@/lib/geo';
import { getOriginOrTarija } from '@/lib/location';
import { timeAgo } from '@/lib/time';
import { applyFeedFilters, countActiveFilters, NO_EXTRA_FILTERS, type FeedExtraFilters, type FeedFilter } from '@/lib/feed';
import { ModalSheet } from '@/components/ModalSheet';
import { Logo } from '@/components/ui/Logo';
import type { PetCard as PetCardType } from '@/types';
import { theme } from '@/theme';

/** Titular emocional: el caso "perdida" más reciente. Si no hay, uno neutro. */
function headline(pets: PetCardType[], dist: (p: PetCardType) => number | undefined) {
  const lost = pets.filter((p) => p.status === 'lost');
  const top = lost[0];
  if (!top) return { id: null, title: 'Ninguna mascota de Tarija sin volver a casa', sub: 'Publica o ayuda a encontrar.' };
  const d = dist(top);
  return {
    id: top.id,
    title: `${top.name} ${timeAgo(top.created_at).replace('hace ', 'lleva ')} lejos de casa.`.replace('lleva un momento', 'se acaba de perder'),
    sub: `¿La viste?${d !== undefined ? ` Está a ${formatDistance(d)} de ti ·` : ''} ${lost.length} ${lost.length === 1 ? 'mascota perdida' : 'mascotas perdidas'}`,
  };
}

function Group<T extends string | number | null>({ title, options, value, onChange }: {
  title: string; options: { v: T; l: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.groupTitle}>{title}</Text>
      <View style={s.chipRow}>
        {options.map((o) => (
          <Pressable key={String(o.v)} accessibilityRole="button" accessibilityState={{ selected: o.v === value }} onPress={() => onChange(o.v)} style={[s.chip, o.v === value && s.chipOn]}>
            <Text style={[s.chipText, o.v === value && s.chipTextOn]}>{o.l}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function FiltersPanel({ value, onChange, onClose }: { value: FeedExtraFilters; onChange: (f: FeedExtraFilters) => void; onClose: () => void }) {
  const set = <K extends keyof FeedExtraFilters>(k: K, v: FeedExtraFilters[K]) => onChange({ ...value, [k]: v });
  return (
    <View style={{ gap: 16 }}>
      <View style={s.panelHead}>
        <Text style={s.panelTitle}>Filtros</Text>
        <Pressable accessibilityRole="button" onPress={() => onChange(NO_EXTRA_FILTERS)}>
          <Text style={s.clear}>Limpiar</Text>
        </Pressable>
      </View>
      <Group title="Especie" value={value.species} onChange={(v) => set('species', v)}
        options={[{ v: 'all', l: 'Todas' }, { v: 'dog', l: 'Perro' }, { v: 'cat', l: 'Gato' }, { v: 'other', l: 'Otro' }]} />
      <Group title="Tamaño" value={value.size} onChange={(v) => set('size', v)}
        options={[{ v: 'all', l: 'Todos' }, { v: 'small', l: 'Pequeño' }, { v: 'medium', l: 'Mediano' }, { v: 'large', l: 'Grande' }]} />
      <Group title="Distancia" value={value.maxKm} onChange={(v) => set('maxKm', v)}
        options={[{ v: null, l: 'Cualquiera' }, { v: 1, l: '≤ 1 km' }, { v: 3, l: '≤ 3 km' }, { v: 5, l: '≤ 5 km' }]} />
      <Group title="Publicado" value={value.since} onChange={(v) => set('since', v)}
        options={[{ v: 'any', l: 'Cualquier fecha' }, { v: '24h', l: 'Últimas 24 h' }, { v: '7d', l: 'Últimos 7 días' }]} />
      <Pressable accessibilityRole="button" style={s.apply} onPress={onClose}>
        <Text style={s.applyText}>Ver resultados</Text>
      </Pressable>
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [status, setStatus] = useState<FeedFilter['status']>('all');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [extra, setExtra] = useState<FeedExtraFilters>(NO_EXTRA_FILTERS);
  const [sheet, setSheet] = useState(false);
  const activeCount = countActiveFilters(extra);

  useEffect(() => {
    const t = setTimeout(() => setSearch(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: FeedFilter = { status, search, sort: 'recent' };
  const pets = useQuery({ queryKey: ['pets', filter], queryFn: () => listPetCards(filter) });
  const originQ = useQuery({ queryKey: ['origin'], queryFn: getOriginOrTarija, staleTime: 60_000 });
  // Si el visitante está lejos de Tarija (p. ej. en una demo), medimos desde el centro de la ciudad.
  const origin = useMemo(() => {
    const o = originQ.data;
    return o && distanceKm(o, TARIJA_CENTER) < 60 ? o : TARIJA_CENTER;
  }, [originQ.data]);
  const dist = (p: PetCardType) =>
    p.lat !== null && p.lng !== null ? distanceKm(origin, { lat: p.lat, lng: p.lng }) : undefined;

  const list = useMemo(() => {
    const data = applyFeedFilters(pets.data ?? [], extra, origin);
    return [...data].sort((a, b) => (dist(a) ?? Infinity) - (dist(b) ?? Infinity));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pets.data, origin, extra]);
  const hero = headline(pets.data ?? [], dist);
  const publish = () => requireAuth(router, session, '/create-pet') && router.push('/create-pet' as any);

  const search_ = (
    <View style={s.search}>
      <Ionicons name="search" size={18} color={theme.palette.muted} />
      <TextInput
        style={s.searchInput}
        placeholder="Buscar por nombre o zona…"
        placeholderTextColor={theme.palette.muted}
        value={text}
        onChangeText={setText}
        returnKeyType="search"
      />
      {text.length > 0 && (
        <Pressable onPress={() => setText('')} accessibilityLabel="Borrar búsqueda">
          <Ionicons name="close-circle" size={18} color={theme.palette.muted} />
        </Pressable>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel="Filtros" onPress={() => setSheet(true)} style={s.filterBtn}>
        <Ionicons name="options-outline" size={18} color={theme.colors.primary} />
        <Text style={s.filterText}>Filtros</Text>
        {activeCount > 0 && (
          <View style={s.badge}><Text style={s.badgeText}>{activeCount}</Text></View>
        )}
      </Pressable>
    </View>
  );

  const aiButton = (
    <Pressable accessibilityRole="button" style={s.aiBtn} onPress={() => router.push('/ai-match' as any)}>
      <Ionicons name="sparkles" size={16} color="#fff" />
      <Text style={s.aiText}>Buscar con IA</Text>
    </Pressable>
  );

  return (
      <View style={s.root}>
        <FlatList
          data={pets.isLoading ? [] : list}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={
            <View style={s.listHeader}>
              <View style={s.topRow}>
                <Logo size={40} withWordmark />
                <View style={s.actions}>
                  {aiButton}
                  {session ? (
                    <NotificationBell />
                  ) : (
                    <Pressable accessibilityRole="button" style={s.loginBtn} onPress={() => router.push('/login' as any)}>
                      <Text style={s.loginText}>Entrar</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              <View style={s.hero}>
                <Pressable
                  accessibilityRole="link"
                  style={{ flex: 1 }}
                  onPress={() => router.push((hero.id ? `/pet/${hero.id}` : '/map') as any)}
                >
                  <Text style={s.heroTitle}>{hero.title}</Text>
                  <Text style={s.heroSub}>{hero.sub}</Text>
                </Pressable>
                <Pressable accessibilityRole="link" style={s.heroGo} onPress={() => router.push('/map' as any)}>
                  <Ionicons name="map" size={18} color="#fff" />
                  <Text style={s.heroGoText}>Ver mapa</Text>
                </Pressable>
              </View>
              <View style={{ paddingHorizontal: 16 }}>{search_}</View>
              <StatusChips value={status} onChange={setStatus} />
            </View>
          }
          contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 110, gap: 14 }}
          renderItem={({ item }) => (
            <View style={s.item}>
              <PetCard pet={item} distanceKm={dist(item)} />
            </View>
          )}
          ListEmptyComponent={
            pets.isLoading ? (
              <View style={{ gap: 14, paddingHorizontal: 16 }}>
                <PetCardSkeleton />
                <PetCardSkeleton />
              </View>
            ) : pets.isError ? (
              <EmptyState icon="cloud-offline-outline" title="No pudimos cargar las publicaciones" hint="Revisa tu conexión e intenta otra vez.">
                <Pressable style={s.retry} onPress={() => pets.refetch()}>
                  <Text style={s.retryText}>Reintentar</Text>
                </Pressable>
              </EmptyState>
            ) : (
              <EmptyState title="No hay publicaciones todavía" hint="Prueba con otro filtro o publica la primera." />
            )
          }
          refreshing={pets.isRefetching && !pets.isLoading}
          onRefresh={() => pets.refetch()}
        />
        <ModalSheet visible={sheet} onClose={() => setSheet(false)}>
          <FiltersPanel value={extra} onChange={setExtra} onClose={() => setSheet(false)} />
        </ModalSheet>
        <Pressable accessibilityRole="button" accessibilityLabel="Publicar mascota" style={s.fab} onPress={publish}>
          <Ionicons name="add" size={26} color="#fff" />
          <Text style={s.fabText}>Publicar</Text>
        </Pressable>
      </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  floatTop: { zIndex: 10, position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, gap: 8 },
  hero: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16,
    backgroundColor: '#FFFBEA', borderWidth: 2, borderColor: theme.palette.ink, borderRadius: theme.radius.lg,
    paddingVertical: 12, paddingHorizontal: 14, ...theme.shadow.card,
  },
  heroGo: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.palette.ink, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 99 },
  heroGoText: { color: '#fff', fontWeight: '800', fontSize: theme.font.sm },
  heroTitle: { fontFamily: theme.fontFamily.display, fontSize: 22, lineHeight: 26, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.5 },
  heroSub: { fontSize: theme.font.sm, color: theme.palette.inkSoft, marginTop: 4 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 6,
    backgroundColor: '#fff', borderRadius: theme.radius.lg, borderWidth: 1.5, borderColor: theme.palette.line,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: theme.palette.ink, outlineStyle: 'none' } as any,
  toggle: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.palette.primarySoft },
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, ...theme.shadow.soft },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: theme.font.xs, fontWeight: '700', color: theme.palette.ink },
  aiBtn: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.palette.ink, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99 },
  aiText: { color: '#fff', fontWeight: '700', fontSize: theme.font.xs },
  sheet: {
    zIndex: 10, position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', padding: 14, paddingBottom: 18,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 8, ...theme.shadow.card,
  },
  grip: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5D8CC', alignSelf: 'center' },
  sheetTitle: { fontFamily: theme.fontFamily.display, fontSize: 18, fontWeight: '700', color: theme.palette.ink },
  none: { color: theme.palette.muted, paddingVertical: 20, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.palette.line },
  thumb: { width: 60, height: 60, borderRadius: 14, borderWidth: 2.5, backgroundColor: '#F3EBE2' },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowName: { fontFamily: theme.fontFamily.display, fontSize: 19, fontWeight: '700', color: theme.palette.ink, flexShrink: 1 },
  rowMeta: { fontSize: theme.font.sm, color: theme.palette.inkSoft },
  rowDist: { fontWeight: '800', fontSize: theme.font.sm, color: theme.palette.ink },
  listHeader: { gap: 12, paddingBottom: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontFamily: theme.fontFamily.display, fontSize: 26, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.5 },
  loginBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.primary },
  loginText: { color: theme.colors.primary, fontWeight: '700', fontSize: 14 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.primary },
  filterText: { color: theme.colors.primary, fontWeight: '700', fontSize: 14 },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  panelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { fontSize: 18, fontWeight: '800', color: '#111827' },
  clear: { color: theme.colors.primary, fontWeight: '700', fontSize: 14 },
  groupTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#fff' },
  chipOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  chipTextOn: { color: '#fff' },
  apply: { backgroundColor: theme.colors.primary, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  applyText: { color: '#fff', fontWeight: '700' },
  logo: { width: 44, height: 44, borderRadius: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  item: { paddingHorizontal: 16 },
  retry: { marginTop: 12, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  retryText: { color: '#fff', fontWeight: '700' },
  fab: {
    zIndex: 10, position: 'absolute', right: 14, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: theme.colors.primary, paddingVertical: 12, paddingLeft: 12, paddingRight: 18, borderRadius: 999, ...theme.shadow.card,
  },
  fabText: { color: '#fff', fontWeight: '800', fontSize: theme.font.md },
});
