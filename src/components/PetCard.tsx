import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { PetCard as PetCardType } from '@/types';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { formatDistance } from '@/lib/geo';
import { timeAgo } from '@/lib/time';
import { theme } from '@/theme';

type Props = { pet: PetCardType; distanceKm?: number };

export function PetCard({ pet, distanceKm }: Props) {
  const router = useRouter();
  const color = STATUS_COLOR[pet.status];
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(`/pet/${pet.id}` as any)}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.92 }]}
    >
      <View style={s.photoWrap}>
        {pet.cover_url ? (
          <Image source={{ uri: pet.cover_url }} style={s.photo} contentFit="cover" transition={200} />
        ) : (
          <View style={[s.photo, s.noPhoto]}>
            <Ionicons name="paw" size={48} color="#D1D5DB" />
          </View>
        )}
        <View style={[s.badge, { backgroundColor: color }]}>
          <Text style={s.badgeText}>{STATUS_LABEL[pet.status]}</Text>
        </View>
        {distanceKm !== undefined && (
          <View style={s.distance}>
            <Ionicons name="navigate" size={12} color="#fff" />
            <Text style={s.distanceText}>{formatDistance(distanceKm)}</Text>
          </View>
        )}
      </View>
      <View style={s.body}>
        <View style={s.titleRow}>
          <Text style={s.name} numberOfLines={1}>{pet.name}</Text>
          <Text style={s.species}>{SPECIES_LABEL[pet.species]}</Text>
        </View>
        <View style={s.row}>
          <Ionicons name="location-outline" size={15} color="#6B7280" />
          <Text style={s.meta} numberOfLines={1}>{pet.location_text}</Text>
        </View>
        <View style={s.footer}>
          <Text style={s.owner} numberOfLines={1}>Publicado por {pet.owner_name}</Text>
          {pet.owner_verified && (
            <View style={s.verified}>
              <Ionicons name="checkmark-circle" size={13} color={theme.colors.found} />
              <Text style={s.verifiedText}>Verificado</Text>
            </View>
          )}
          <Text style={s.time}>{timeAgo(pet.created_at)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', aspectRatio: 16 / 10, backgroundColor: '#F3F4F6' },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  distance: {
    position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(17,24,39,0.7)', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999,
  },
  distanceText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  body: { padding: 14, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 18, fontWeight: '700', color: '#111827' },
  species: { fontSize: 13, color: '#6B7280' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flex: 1, fontSize: 14, color: '#4B5563' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  owner: { flexShrink: 1, fontSize: 12, color: '#6B7280' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verifiedText: { fontSize: 12, color: theme.colors.found, fontWeight: '600' },
  time: { marginLeft: 'auto', fontSize: 12, color: '#9CA3AF' },
});
