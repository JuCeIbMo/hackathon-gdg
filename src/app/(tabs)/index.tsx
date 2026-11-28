import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listPetCards } from '@/api/pets';
import { PetCard } from '@/components/PetCard';
import { NotificationBell } from '@/components/NotificationBell';
import { StatusChips } from '@/components/StatusChips';
import { EmptyState } from '@/components/EmptyState';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { distanceKm } from '@/lib/geo';
import { getOriginOrTarija } from '@/lib/location';
import { applyFeedFilters, countActiveFilters, NO_EXTRA_FILTERS, type FeedExtraFilters, type FeedFilter } from '@/lib/feed';
import { ModalSheet } from '@/components/ModalSheet';
import { TARIJA_CENTER } from '@/lib/constants';
import { theme } from '@/theme';

function Skeleton() {
  return (
    <View style={s.skeleton}>
      <View style={s.skPhoto} />
      <View style={[s.skLine, { width: '50%' }]} />
      <View style={[s.skLine, { width: '75%' }]} />
    </View>
  );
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
  const [sort, setSort] = useState<FeedFilter['sort']>('recent');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [extra, setExtra] = useState<FeedExtraFilters>(NO_EXTRA_FILTERS);
  const [sheet, setSheet] = useState(false);
  const activeCount = countActiveFilters(extra);

  useEffect(() => {
    const t = setTimeout(() => setSearch(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: FeedFilter = { status, search, sort };
  const pets = useQuery({ queryKey: ['pets', filter], queryFn: () => listPetCards(filter) });
  const origin = useQuery({
    queryKey: ['origin'],
    queryFn: getOriginOrTarija,
    enabled: sort === 'nearby' || extra.maxKm !== null,
    staleTime: 60_000,
  });

  const visible = applyFeedFilters(pets.data ?? [], extra, origin.data ?? TARIJA_CENTER);

  const header = (
    <View style={s.header}>
      <View style={s.topRow}>
        <View style={s.brand}>
          <View style={s.logo}>
            <Ionicons name="paw" size={20} color="#fff" />
          </View>
          <Text style={s.brandText}>Roquito</Text>
        </View>
        <View style={s.actions}>
          <Pressable accessibilityRole="button" style={s.aiBtn} onPress={() => router.push('/ai-match' as any)}>
            <Ionicons name="sparkles" size={16} color="#fff" />
            <Text style={s.aiText}>Buscar con IA</Text>
          </Pressable>
          {session ? (
            <NotificationBell />
          ) : (
            <Pressable accessibilityRole="button" style={s.loginBtn} onPress={() => router.push('/login' as any)}>
              <Text style={s.loginText}>Entrar</Text>
            </Pressable>
          )}
        </View>
      </View>
      <View style={s.search}>
        <Ionicons name="search" size={18} color="#9CA3AF" />
        <TextInput
          style={s.searchInput}
          placeholder="Buscar mascota por nombre o zona…"
          placeholderTextColor="#9CA3AF"
          value={text}
          onChangeText={setText}
          returnKeyType="search"
        />
        {text.length > 0 && (
          <Pressable onPress={() => setText('')} accessibilityLabel="Borrar búsqueda">
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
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
      <StatusChips value={status} onChange={setStatus} />
      <View style={s.sortRow}>
        {(['recent', 'nearby'] as const).map((k) => (
          <Pressable key={k} onPress={() => setSort(k)} style={[s.sortBtn, sort === k && s.sortActive]}>
            <Text style={[s.sortText, sort === k && s.sortTextActive]}>
              {k === 'recent' ? 'Recientes' : 'Más cercanas'}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={s.root}>
      <FlatList
        data={pets.isLoading ? [] : visible}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        stickyHeaderIndices={[]}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 110, gap: 14 }}
        renderItem={({ item }) => (
          <View style={s.item}>
            <PetCard
              pet={item}
              distanceKm={
                sort === 'nearby' && origin.data && item.lat !== null && item.lng !== null
                  ? distanceKm(origin.data, { lat: item.lat, lng: item.lng })
                  : undefined
              }
            />
          </View>
        )}
        ListEmptyComponent={
          pets.isLoading ? (
            <View style={{ gap: 14, paddingHorizontal: 16 }}>
              <Skeleton />
              <Skeleton />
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
      {pets.isFetching && !pets.isLoading && <ActivityIndicator style={s.spinner} color={theme.colors.primary} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Publicar mascota"
        style={s.fab}
        onPress={() => requireAuth(router, session, '/create-pet') && router.push('/create-pet' as any)}
      >
        <Ionicons name="add" size={32} color="#fff" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAF9' },
  header: { gap: 12, paddingBottom: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 34, height: 34, borderRadius: 10, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 24, fontWeight: '800', color: '#111827' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loginBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.primary },
  loginText: { color: theme.colors.primary, fontWeight: '700', fontSize: 14 },
  aiBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  aiText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingHorizontal: 14,
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB',
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827', outlineStyle: 'none' } as any,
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
  sortRow: { alignItems: 'center', flexDirection: 'row', gap: 16, paddingHorizontal: 16 },
  sortBtn: { paddingVertical: 4, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  sortActive: { borderBottomColor: theme.colors.primary },
  sortText: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
  sortTextActive: { color: '#111827' },
  item: { paddingHorizontal: 16 },
  skeleton: { backgroundColor: '#fff', borderRadius: 16, padding: 0, paddingBottom: 16, gap: 10, overflow: 'hidden' },
  skPhoto: { aspectRatio: 16 / 10, backgroundColor: '#EEE' },
  skLine: { height: 14, borderRadius: 7, backgroundColor: '#EEE', marginHorizontal: 14 },
  spinner: { position: 'absolute', top: 12, alignSelf: 'center' },
  retry: { marginTop: 12, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  retryText: { color: '#fff', fontWeight: '700' },
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 58, height: 58, borderRadius: 29,
    backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
