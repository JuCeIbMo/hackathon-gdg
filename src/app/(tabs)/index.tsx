import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listPetCards } from '@/api/pets';
import { PetCard } from '@/components/PetCard';
import { PetPoster } from '@/components/PetPoster';
import PetMap from '@/components/map/PetMap';
import { StatusChips } from '@/components/StatusChips';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PetCardSkeleton } from '@/components/ui/Skeleton';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { TARIJA_CENTER } from '@/lib/constants';
import { distanceKm, formatDistance } from '@/lib/geo';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { getOriginOrTarija } from '@/lib/location';
import { timeAgo } from '@/lib/time';
import type { FeedFilter } from '@/lib/feed';
import type { PetCard as PetCardType } from '@/types';
import { theme } from '@/theme';

const LEGEND = [
  { label: 'Perdida', color: theme.colors.lost },
  { label: 'Encontrada', color: theme.colors.found },
  { label: 'Adopción', color: theme.colors.adoption },
];

/** Titular emocional: el caso "perdida" más reciente. Si no hay, uno neutro. */
function headline(pets: PetCardType[], dist: (p: PetCardType) => number | undefined) {
  const lost = pets.filter((p) => p.status === 'lost');
  const top = lost[0];
  if (!top) return { title: 'Ninguna mascota de Tarija sin volver a casa', sub: 'Publica o ayuda a encontrar.' };
  const d = dist(top);
  return {
    title: `${top.name} ${timeAgo(top.created_at).replace('hace ', 'lleva ')} lejos de casa.`.replace('lleva un momento', 'se acaba de perder'),
    sub: `¿La viste?${d !== undefined ? ` Está a ${formatDistance(d)} de ti ·` : ''} ${lost.length} ${lost.length === 1 ? 'mascota perdida' : 'mascotas perdidas'}`,
  };
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [status, setStatus] = useState<FeedFilter['status']>('all');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'map' | 'list'>(Platform.OS === 'web' ? 'map' : 'list');
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
    const data = pets.data ?? [];
    return [...data].sort((a, b) => (dist(a) ?? Infinity) - (dist(b) ?? Infinity));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pets.data, origin]);
  const selected = list.find((p) => p.id === selectedId) ?? null;
  const hero = headline(pets.data ?? [], dist);
  const openPet = (id: string) => router.push(`/pet/${id}` as any);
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={view === 'map' ? 'Ver como lista' : 'Ver mapa'}
        onPress={() => setView(view === 'map' ? 'list' : 'map')}
        style={s.toggle}
      >
        <Ionicons name={view === 'map' ? 'list' : 'map'} size={18} color={theme.palette.ink} />
      </Pressable>
    </View>
  );

  const aiButton = (
    <Pressable accessibilityRole="button" style={s.aiBtn} onPress={() => router.push('/ai-match' as any)}>
      <Ionicons name="sparkles" size={16} color="#fff" />
      <Text style={s.aiText}>Buscar con IA</Text>
    </Pressable>
  );

  // ---------- Vista lista (también móvil nativo) ----------
  if (view === 'list') {
    return (
      <View style={s.root}>
        <FlatList
          data={pets.isLoading ? [] : list}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={
            <View style={s.listHeader}>
              <View style={s.topRow}>
                <Text style={s.brandText}>Roquito</Text>
                {aiButton}
              </View>
              {search_}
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
        <Pressable accessibilityRole="button" accessibilityLabel="Publicar mascota" style={s.fab} onPress={publish}>
          <Ionicons name="add" size={26} color="#fff" />
          <Text style={s.fabText}>Publicar</Text>
        </Pressable>
      </View>
    );
  }

  // ---------- Vista mapa ----------
  return (
    <View style={s.root}>
      <PetMap pets={list} selectedId={selectedId} onSelect={setSelectedId} />

      <View style={[s.floatTop, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <View style={s.hero}>
          <Text style={s.heroTitle}>{hero.title}</Text>
          <Text style={s.heroSub}>{hero.sub}</Text>
        </View>
        {search_}
        <View style={s.legend}>
          {LEGEND.map((l) => (
            <View key={l.label} style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: l.color }]} />
              <Text style={s.legendText}>{l.label}</Text>
            </View>
          ))}
          {aiButton}
        </View>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel="Publicar mascota" style={[s.fab, { bottom: selected ? 330 : 310 }]} onPress={publish}>
        <Ionicons name="add" size={26} color="#fff" />
        <Text style={s.fabText}>Publicar</Text>
      </Pressable>

      <View style={s.sheet}>
        {selected ? (
          <PetPoster pet={selected} distanceKm={dist(selected)} onClose={() => setSelectedId(null)} onOpen={() => openPet(selected.id)} />
        ) : (
          <>
            <View style={s.grip} />
            <Text style={s.sheetTitle}>Cerca de ti</Text>
            <StatusChips value={status} onChange={setStatus} />
            {pets.isLoading ? (
              <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 24 }} />
            ) : list.length === 0 ? (
              <Text style={s.none}>No hay publicaciones con este filtro.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 160 }} showsVerticalScrollIndicator={false}>
                {list.map((p) => {
                  const d = dist(p);
                  return (
                    <Pressable key={p.id} style={s.row} onPress={() => setSelectedId(p.id)} accessibilityRole="button">
                      {p.cover_url ? (
                        <Image source={{ uri: p.cover_url }} style={[s.thumb, { borderColor: STATUS_COLOR[p.status] }]} contentFit="cover" />
                      ) : (
                        <View style={[s.thumb, s.thumbEmpty, { borderColor: STATUS_COLOR[p.status] }]}>
                          <Ionicons name="paw" size={22} color="#E5D8CC" />
                        </View>
                      )}
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={s.rowTitle}>
                          <Text style={s.rowName} numberOfLines={1}>{p.name}</Text>
                          <Badge label={STATUS_LABEL[p.status]} color={STATUS_COLOR[p.status]} />
                        </View>
                        <Text style={s.rowMeta} numberOfLines={1}>
                          {SPECIES_LABEL[p.species]} · {p.location_text} · {timeAgo(p.created_at)}
                        </Text>
                      </View>
                      {d !== undefined && <Text style={s.rowDist}>{formatDistance(d)}</Text>}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  floatTop: { zIndex: 10, position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, gap: 8 },
  hero: {
    backgroundColor: '#FFFBEA', borderWidth: 2, borderColor: theme.palette.ink, borderRadius: theme.radius.lg,
    paddingVertical: 12, paddingHorizontal: 14, ...theme.shadow.card,
  },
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
  brandText: { fontFamily: theme.fontFamily.display, fontSize: 26, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.5 },
  item: { paddingHorizontal: 16 },
  retry: { marginTop: 12, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  retryText: { color: '#fff', fontWeight: '700' },
  fab: {
    zIndex: 10, position: 'absolute', right: 14, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: theme.colors.primary, paddingVertical: 12, paddingLeft: 12, paddingRight: 18, borderRadius: 999, ...theme.shadow.card,
  },
  fabText: { color: '#fff', fontWeight: '800', fontSize: theme.font.md },
});
