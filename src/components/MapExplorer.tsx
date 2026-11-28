import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPetCard, listPetCards } from '@/api/pets';
import { listRecentSightings } from '@/api/sightings';
import { supabase } from '@/api/supabase';
import { PetPoster } from '@/components/PetPoster';
import { PetMap } from '@/components/PetMap';
import { StatusChips } from '@/components/StatusChips';
import { Badge } from '@/components/ui/Badge';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { TARIJA_CENTER } from '@/lib/constants';
import { distanceKm, formatDistance } from '@/lib/geo';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { getCurrentLatLng, getOriginOrTarija } from '@/lib/location';
import { petsToPins, type Pin } from '@/lib/mapPins';
import { timeAgo } from '@/lib/time';
import type { FeedFilter } from '@/lib/feed';
import type { LatLng, PetCard as PetCardType } from '@/types';
import { theme } from '@/theme';

const LEGEND = [
  { label: 'Perdida', color: theme.colors.lost },
  { label: 'Encontrada', color: theme.colors.found },
  { label: 'Adopción', color: theme.colors.adoption },
  { label: 'Avistamiento', color: theme.colors.sighting },
];

const KEY = ['map-pets'];
const ALL: FeedFilter = { status: 'all', search: '', sort: 'recent' };
const NEW_MS = 3000;

/** Realtime: publicaciones y avistamientos nuevos aparecen sin recargar (con pulso). */
function useLiveMap(onNew: (id: string) => void) {
  const qc = useQueryClient();
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel(`map-live-${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pets' }, async (payload) => {
          if (payload.eventType !== 'INSERT' && payload.eventType !== 'UPDATE') return;
          const id = (payload.new as { id?: string }).id;
          if (!id) return;
          try {
            const card = await getPetCard(id);
            qc.setQueryData<PetCardType[]>(KEY, (old = []) => {
              const rest = old.filter((p) => p.id !== id);
              return card ? [card, ...rest] : rest;
            });
            if (payload.eventType === 'INSERT' && card) onNew(id);
          } catch {
            /* el siguiente refetch lo corrige */
          }
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sightings' }, () => {
          qc.invalidateQueries({ queryKey: ['map-sightings'] });
        })
        .subscribe();
    } catch {
      /* sin realtime el mapa sigue funcionando */
    }
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [qc, onNew]);
}

export default function MapExplorer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [status, setStatus] = useState<FeedFilter['status']>('all');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [center, setCenter] = useState<LatLng | undefined>();
  const [locating, setLocating] = useState(false);
  const [newIds, setNewIds] = useState<string[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim().toLowerCase()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const onNew = useMemo(
    () => (id: string) => {
      setNewIds((n) => [...n, id]);
      setTimeout(() => setNewIds((n) => n.filter((x) => x !== id)), NEW_MS);
    },
    [],
  );
  useLiveMap(onNew);

  const pets = useQuery({ queryKey: KEY, queryFn: () => listPetCards(ALL) });
  const sightings = useQuery({ queryKey: ['map-sightings'], queryFn: () => listRecentSightings() });
  const originQ = useQuery({ queryKey: ['origin'], queryFn: getOriginOrTarija, staleTime: 60_000 });
  // Si el visitante está lejos de Tarija (p. ej. en una demo), medimos desde el centro de la ciudad.
  const origin = useMemo(() => {
    const o = originQ.data;
    return o && distanceKm(o, TARIJA_CENTER) < 60 ? o : TARIJA_CENTER;
  }, [originQ.data]);
  const dist = (p: PetCardType) =>
    p.lat !== null && p.lng !== null ? distanceKm(origin, { lat: p.lat, lng: p.lng }) : undefined;

  const list = useMemo(() => {
    const data = (pets.data ?? []).filter(
      (p) =>
        (status === 'all' || p.status === status) &&
        (!search || p.name.toLowerCase().includes(search) || (p.location_text ?? '').toLowerCase().includes(search)),
    );
    return data.sort((a, b) => (dist(a) ?? Infinity) - (dist(b) ?? Infinity));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pets.data, origin, status, search]);

  const pins = useMemo(
    () =>
      petsToPins(list, status === 'all' || status === 'lost' ? sightings.data ?? [] : []).map((p) =>
        newIds.includes(p.id) ? { ...p, isNew: true } : p,
      ),
    [list, sightings.data, status, newIds],
  );

  const nearMe = async () => {
    setLocating(true);
    const here = await getCurrentLatLng();
    setLocating(false);
    if (here) setCenter({ ...here });
  };

  const selected = list.find((p) => p.id === selectedId) ?? null;
  const onPin = (pin: Pin) => setSelectedId(pin.petId);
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
    </View>
  );

  const aiButton = (
    <Pressable accessibilityRole="button" style={s.aiBtn} onPress={() => router.push('/ai-match' as any)}>
      <Ionicons name="sparkles" size={16} color="#fff" />
      <Text style={s.aiText}>Buscar con IA</Text>
    </Pressable>
  );

  // ---------- Vista mapa ----------
  return (
    <View style={s.root}>
      <PetMap pins={pins} center={center} selectedId={selectedId} onPinPress={onPin} />

      <View style={[s.floatTop, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <View style={s.searchRow}>
          <View style={{ flex: 1 }}>{search_}</View>
          {aiButton}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.legend} style={s.legendScroll}>
          {LEGEND.map((l) => (
            <View key={l.label} style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: l.color }]} />
              <Text style={s.legendText}>{l.label}</Text>
            </View>
          ))}
        </ScrollView>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Centrar el mapa en mi ubicación"
        style={[s.near, { bottom: selected ? 330 : 310 }]}
        onPress={nearMe}
        disabled={locating}
      >
        {locating ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Ionicons name="locate" size={18} color={theme.colors.primary} />
        )}
        <Text style={s.nearText}>Cerca de mí</Text>
      </Pressable>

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
            <View style={{ marginHorizontal: -14 }}><StatusChips value={status} onChange={setStatus} compact /></View>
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
    backgroundColor: '#fff', borderRadius: theme.radius.lg, borderWidth: 2, borderColor: theme.palette.ink,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: theme.palette.ink, outlineStyle: 'none' } as any,
  toggle: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.palette.primarySoft },
  legendScroll: { flexGrow: 0, marginHorizontal: -12 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingBottom: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingLeft: 6, paddingRight: 9, paddingVertical: 5, borderRadius: theme.radius.sm, ...theme.shadow.soft },
  legendDot: { width: 7, height: 16 },
  legendText: { fontSize: theme.font.xs, fontWeight: '700', color: theme.palette.ink },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  near: {
    zIndex: 10, position: 'absolute', left: 14, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 12, borderRadius: theme.radius.lg, ...theme.shadow.card,
  },
  nearText: { fontWeight: '700', color: theme.palette.ink, fontSize: theme.font.sm },
  aiBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.palette.ink, paddingHorizontal: 14, paddingVertical: 13, borderRadius: theme.radius.lg },
  aiText: { color: '#fff', fontWeight: '700', fontSize: theme.font.xs },
  sheet: {
    zIndex: 10, position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', padding: 14, paddingBottom: 18,
    borderTopLeftRadius: theme.radius.xl, borderTopRightRadius: theme.radius.xl, gap: 10, ...theme.shadow.card,
  },
  grip: { width: 40, height: 4, borderRadius: 2, backgroundColor: theme.palette.line, alignSelf: 'center' },
  sheetTitle: { fontFamily: theme.fontFamily.display, fontSize: 18, fontWeight: '700', color: theme.palette.ink },
  none: { color: theme.palette.muted, paddingVertical: 20, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.palette.line },
  thumb: { width: 60, height: 60, borderLeftWidth: 6, backgroundColor: theme.palette.wash },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowName: { fontFamily: theme.fontFamily.display, fontSize: 19, fontWeight: '700', color: theme.palette.ink, flexShrink: 1 },
  rowMeta: { fontSize: theme.font.sm, color: theme.palette.inkSoft },
  rowDist: { fontWeight: '800', fontSize: theme.font.sm, color: theme.palette.ink },
  listHeader: { gap: 12, paddingBottom: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  brandText: { fontFamily: theme.fontFamily.display, fontSize: 26, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.5 },
  item: { paddingHorizontal: 16 },
  retry: { marginTop: 12, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: theme.radius.lg },
  retryText: { color: '#fff', fontWeight: '700' },
  fab: {
    zIndex: 10, position: 'absolute', right: 14, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: theme.colors.primary, paddingVertical: 14, paddingLeft: 14, paddingRight: 20, borderRadius: theme.radius.lg, ...theme.shadow.card,
  },
  fabText: { color: '#fff', fontWeight: '800', fontSize: theme.font.md },
});
