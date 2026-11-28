import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listPetCards } from '@/api/pets';
import { PetCard } from '@/components/PetCard';
import { LostFeature } from '@/components/LostFeature';
import { NotificationBell } from '@/components/NotificationBell';
import { StatusChips } from '@/components/StatusChips';
import { EmptyState } from '@/components/ui/EmptyState';
import { Faja } from '@/components/ui/Ribbon';
import { PetCardSkeleton } from '@/components/ui/Skeleton';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { TARIJA_CENTER } from '@/lib/constants';
import { distanceKm } from '@/lib/geo';
import { getOriginOrTarija } from '@/lib/location';
import type { FeedFilter } from '@/lib/feed';
import type { PetCard as PetCardType } from '@/types';
import { theme } from '@/theme';

const ALL: FeedFilter = { status: 'all', search: '', sort: 'recent' };

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [status, setStatus] = useState<FeedFilter['status']>('all');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setSearch(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const filter: FeedFilter = { status, search, sort: 'recent' };
  const pets = useQuery({ queryKey: ['pets', filter], queryFn: () => listPetCards(filter) });
  // La misma consulta que usa el mapa: alimenta los contadores de las cintas y la búsqueda destacada.
  const all = useQuery({ queryKey: ['map-pets'], queryFn: () => listPetCards(ALL) });
  const originQ = useQuery({ queryKey: ['origin'], queryFn: getOriginOrTarija, staleTime: 60_000 });
  // Si el visitante está lejos de Tarija (p. ej. en una demo), medimos desde el centro de la ciudad.
  const origin = useMemo(() => {
    const o = originQ.data;
    return o && distanceKm(o, TARIJA_CENTER) < 60 ? o : TARIJA_CENTER;
  }, [originQ.data]);
  const dist = (p: PetCardType) =>
    p.lat !== null && p.lng !== null ? distanceKm(origin, { lat: p.lat, lng: p.lng }) : undefined;
  const near = (a: PetCardType, b: PetCardType) => (dist(a) ?? Infinity) - (dist(b) ?? Infinity);

  const counts = useMemo(() => {
    const data = all.data ?? [];
    const by = (st: string) => data.filter((p) => p.status === st).length;
    return { all: data.length, lost: by('lost'), found: by('found'), adoption: by('adoption'), resolved: by('resolved') };
  }, [all.data]);

  // La búsqueda destacada: la perdida más cercana (solo en «Todas» o «Perdidas», sin texto buscado).
  const featured = useMemo(() => {
    if (search || (status !== 'all' && status !== 'lost')) return null;
    const lost = (all.data ?? []).filter((p) => p.status === 'lost').sort(near);
    return lost[0] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.data, origin, status, search]);

  const list = useMemo(
    () => [...(pets.data ?? [])].filter((p) => p.id !== featured?.id).sort(near),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pets.data, origin, featured],
  );
  const publish = () => requireAuth(router, session, '/create-pet') && router.push('/create-pet' as any);

  const header = (
    <View style={s.header}>
      <View style={[s.topBar, { paddingTop: insets.top + 12 }]}>
        <Text style={s.wordmark} accessibilityRole="header">Roquito</Text>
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
      <Faja height={8} />
      <View style={s.filters}>
        <StatusChips value={status} onChange={setStatus} counts={counts} />
      </View>
      {featured && (
        <LostFeature
          pet={featured}
          distanceKm={dist(featured)}
          othersLost={Math.max(0, counts.lost - 1)}
        />
      )}
      <View style={s.listHead}>
        <Text style={s.listTitle}>{featured ? 'Más cerca de ti' : 'Cerca de ti'}</Text>
        <View style={s.search}>
          <Ionicons name="search" size={18} color={theme.palette.muted} />
          <TextInput
            style={s.searchInput}
            accessibilityLabel="Buscar por nombre o barrio"
            placeholder="Nombre o barrio"
            placeholderTextColor={theme.palette.muted}
            value={text}
            onChangeText={setText}
            returnKeyType="search"
          />
          {text.length > 0 && (
            <Pressable onPress={() => setText('')} accessibilityLabel="Borrar búsqueda" hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={theme.palette.muted} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <View style={s.root}>
      <FlatList
        data={pets.isLoading ? [] : list}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 120 }}
        renderItem={({ item }) => <PetCard pet={item} distanceKm={dist(item)} />}
        ListEmptyComponent={
          pets.isLoading ? (
            <View>
              <PetCardSkeleton />
              <PetCardSkeleton />
              <PetCardSkeleton />
            </View>
          ) : pets.isError ? (
            <EmptyState icon="cloud-offline-outline" title="No pudimos cargar las publicaciones" hint="Revisa tu conexión e intenta otra vez.">
              <Pressable style={s.retry} onPress={() => pets.refetch()}>
                <Text style={s.retryText}>Reintentar</Text>
              </Pressable>
            </EmptyState>
          ) : featured ? undefined : (
            <EmptyState title="Nada con este filtro" hint="Prueba otra cinta o publica la primera." />
          )
        }
        refreshing={pets.isRefetching && !pets.isLoading}
        onRefresh={() => {
          pets.refetch();
          all.refetch();
        }}
      />
      <Pressable accessibilityRole="button" accessibilityLabel="Publicar mascota" style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.97 }] }]} onPress={publish}>
        <Ionicons name="add" size={26} color="#fff" />
        <Text style={s.fabText}>Publicar</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { gap: 0 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  wordmark: { fontFamily: theme.fontFamily.display, fontSize: 34, lineHeight: 38, fontWeight: '800', color: theme.palette.ink, letterSpacing: -1.4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.palette.ink, paddingHorizontal: 14, minHeight: 40, borderRadius: theme.radius.lg },
  aiText: { color: '#fff', fontWeight: '800', fontSize: theme.font.sm },
  loginBtn: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: theme.radius.lg, borderWidth: 2, borderColor: theme.palette.ink },
  loginText: { color: theme.palette.ink, fontWeight: '800', fontSize: theme.font.sm },
  filters: { paddingBottom: 22 },
  listHead: { paddingHorizontal: 16, paddingTop: 28, paddingBottom: 10, gap: 10, borderBottomWidth: 2, borderBottomColor: theme.palette.ink },
  listTitle: { fontFamily: theme.fontFamily.display, fontSize: theme.font.xl, fontWeight: '800', color: theme.palette.ink, letterSpacing: -0.6 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 10, minHeight: 46,
    backgroundColor: theme.palette.wash, borderRadius: theme.radius.lg,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: theme.font.md, color: theme.palette.ink, outlineStyle: 'none' } as any,
  retry: { marginTop: 12, backgroundColor: theme.colors.primary, paddingHorizontal: 18, paddingVertical: 12, borderRadius: theme.radius.lg },
  retryText: { color: '#fff', fontWeight: '800' },
  fab: {
    position: 'absolute', right: 16, bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: theme.colors.primary, minHeight: 56, paddingLeft: 16, paddingRight: 22, borderRadius: theme.radius.lg, ...theme.shadow.card,
  },
  fabText: { color: '#fff', fontWeight: '800', fontSize: theme.font.lg },
});
