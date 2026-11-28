import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listRecentSightings } from '@/api/sightings';
import { getPetCard, listPetCards } from '@/api/pets';
import { supabase } from '@/api/supabase';
import { PetMap } from '@/components/PetMap';
import { StatusChips } from '@/components/StatusChips';
import { EmptyState } from '@/components/EmptyState';
import { petsToPins, PIN_COLOR, type Pin } from '@/lib/mapPins';
import { STATUS_LABEL } from '@/lib/labels';
import { getCurrentLatLng } from '@/lib/location';
import type { FeedFilter } from '@/lib/feed';
import type { LatLng, PetCard } from '@/types';
import { theme } from '@/theme';

const KEY = ['map-pets'];
const NEW_MS = 3000;
const MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
const FILTER: FeedFilter = { status: 'all', search: '', sort: 'recent' };

export default function MapTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [status, setStatus] = useState<FeedFilter['status']>('all');
  const [selected, setSelected] = useState<Pin | null>(null);
  const [center, setCenter] = useState<LatLng | undefined>();
  const [locating, setLocating] = useState(false);
  const [newIds, setNewIds] = useState<string[]>([]);

  const { data: sightings = [] } = useQuery({ queryKey: ['map-sightings'], queryFn: () => listRecentSightings() });
  const { data: pets = [], isLoading } = useQuery({ queryKey: KEY, queryFn: () => listPetCards(FILTER) });

  // Realtime de avistamientos nuevos.
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('map-sightings')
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
  }, [qc]);

  // Realtime: publicaciones nuevas o actualizadas aparecen sin recargar.
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('map-pets')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pets' }, async (payload) => {
          if (payload.eventType !== 'INSERT' && payload.eventType !== 'UPDATE') return;
          const id = (payload.new as { id?: string }).id;
          if (!id) return;
          try {
            const card = await getPetCard(id);
            qc.setQueryData<PetCard[]>(KEY, (old = []) => {
              const rest = old.filter((p) => p.id !== id);
              return card ? [card, ...rest] : rest;
            });
            if (payload.eventType === 'INSERT' && card) {
              setNewIds((n) => [...n, id]);
              setTimeout(() => setNewIds((n) => n.filter((x) => x !== id)), NEW_MS);
            }
          } catch {
            /* ignorar: el siguiente refetch lo corrige */
          }
        })
        .subscribe();
    } catch {
      /* realtime no disponible: el mapa sigue funcionando sin push */
    }
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [qc]);

  const pins = useMemo(() => {
    const all = petsToPins(pets, sightings).map((p) => (newIds.includes(p.id) ? { ...p, isNew: true } : p));
    if (status === 'all') return all;
    return all.filter((p) => p.kind === status || (status === 'lost' && p.kind === 'sighting'));
  }, [pets, sightings, newIds, status]);

  const nearMe = useCallback(async () => {
    setLocating(true);
    const here = await getCurrentLatLng();
    setLocating(false);
    if (here) setCenter({ ...here });
  }, []);

  const selectedPet = selected ? pets.find((p) => p.id === selected.petId) : undefined;

  if (!MAPS_KEY) {
    const list = petsToPins(pets, sightings);
    return (
      <View style={[s.root, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>Mapa</Text>
        <View style={s.fallback}>
          <Ionicons name="map-outline" size={28} color={theme.colors.primary} />
          <Text style={s.fallbackText}>Configura EXPO_PUBLIC_GOOGLE_MAPS_API_KEY para ver el mapa</Text>
        </View>
        {isLoading ? <ActivityIndicator style={{ marginTop: 24 }} /> : null}
        {!isLoading && list.length === 0 ? (
          <EmptyState icon="paw-outline" title="Sin mascotas con ubicación" hint="Aún no hay publicaciones con ubicación." />
        ) : null}
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {list.map((p) => (
            <Pressable key={p.id} style={s.row} onPress={() => router.push(`/pet/${p.petId}`)}>
              <View style={[s.dot, { backgroundColor: PIN_COLOR[p.kind] }]} />
              <Text style={s.rowText}>{p.title}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={s.full}>
      <PetMap pins={pins} center={center} onPinPress={setSelected} />
      <View style={[s.chips, { top: insets.top + 8 }]} pointerEvents="box-none">
        <StatusChips value={status} onChange={setStatus} />
      </View>
      <Pressable accessibilityRole="button" onPress={nearMe} style={[s.near, { top: insets.top + 60 }]}>
        {locating ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="locate" size={18} color={theme.colors.primary} />}
        <Text style={s.nearText}>Cerca de mí</Text>
      </Pressable>
      {selected ? (
        <View style={s.card}>
          {selected.photo ? <Image source={{ uri: selected.photo }} style={s.photo} /> : <View style={[s.photo, s.noPhoto]}><Ionicons name="paw" size={28} color="#9CA3AF" /></View>}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.cardTitle} numberOfLines={1}>{selected.title}</Text>
            <View style={[s.badge, { backgroundColor: PIN_COLOR[selected.kind] }]}>
              <Text style={s.badgeText}>{selected.kind === 'sighting' ? 'Avistamiento' : STATUS_LABEL[selectedPet?.status ?? selected.kind]}</Text>
            </View>
            <Pressable accessibilityRole="link" onPress={() => router.push(`/pet/${selected.petId}`)}>
              <Text style={s.link}>Ver detalles</Text>
            </Pressable>
          </View>
          <Pressable accessibilityLabel="Cerrar" onPress={() => setSelected(null)} hitSlop={10}>
            <Ionicons name="close" size={22} color="#6B7280" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAF9' },
  title: { fontSize: 26, fontWeight: '800', color: '#111827', paddingHorizontal: 16, paddingBottom: 12 },
  full: { flex: 1, backgroundColor: '#E5E7EB' },
  chips: { position: 'absolute', left: 0, right: 0 },
  near: {
    position: 'absolute', left: 16, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  nearText: { fontWeight: '700', color: '#111827', fontSize: 14 },
  card: {
    position: 'absolute', left: 16, right: 16, bottom: 16, flexDirection: 'row', gap: 12, alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 16, padding: 12,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  photo: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#F3F4F6' },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#111827' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  link: { color: theme.colors.primary, fontWeight: '700', fontSize: 14 },
  fallback: {
    marginHorizontal: 16, padding: 16, borderRadius: 14, backgroundColor: '#FFF7ED', borderWidth: 1,
    borderColor: '#FED7AA', flexDirection: 'row', gap: 12, alignItems: 'center',
  },
  fallbackText: { flex: 1, color: '#9A3412', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', padding: 14, borderRadius: 12 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  rowText: { fontWeight: '600', color: '#111827' },
});
