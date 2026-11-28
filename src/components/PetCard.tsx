import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { PetCard as PetCardType } from '@/types';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { formatDistance } from '@/lib/geo';
import { timeAgo } from '@/lib/time';
import { Badge } from '@/components/ui/Badge';
import { ShareButton } from '@/components/ui/ShareButton';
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
            <Ionicons name="paw" size={56} color="#E5D8CC" />
          </View>
        )}
        <View style={s.badgeSlot}>
          <Badge label={STATUS_LABEL[pet.status]} color={color} onPhoto />
        </View>
        <View style={s.shareSlot}>
          <ShareButton pet={pet} compact />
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
          <Ionicons name="location-outline" size={16} color={theme.palette.muted} />
          <Text style={s.meta} numberOfLines={1}>{pet.location_text}</Text>
        </View>
        <View style={s.footer}>
          <View style={s.ownerWrap}>
            <Text style={s.owner} numberOfLines={1}>Publicado por {pet.owner_name}</Text>
            {pet.owner_verified && (
              <View style={s.verified}>
                <Ionicons name="checkmark-circle" size={14} color={theme.colors.found} />
                <Text style={s.verifiedText}>Verificado</Text>
              </View>
            )}
          </View>
          <Text style={s.time}>{timeAgo(pet.created_at)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.palette.line,
    ...theme.shadow.soft,
  },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#F3EBE2' },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  shareSlot: { position: 'absolute', right: 12, bottom: 12 },
  badgeSlot: { position: 'absolute', top: 12, left: 12 },
  distance: {
    position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(31,22,17,0.78)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radius.pill,
  },
  distanceText: { color: '#fff', fontSize: theme.font.xs, fontWeight: '700' },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontFamily: theme.fontFamily.display, fontSize: theme.font.xl, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.3 },
  species: { fontSize: theme.font.sm, fontWeight: '700', color: theme.palette.primaryDark, textTransform: 'uppercase', letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flex: 1, fontSize: theme.font.md, color: theme.palette.inkSoft },
  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.palette.line,
  },
  ownerWrap: { flex: 1, gap: 2 },
  owner: { fontSize: theme.font.sm, color: theme.palette.inkSoft },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  verifiedText: { fontSize: theme.font.xs, color: '#15803D', fontWeight: '700' },
  time: { fontSize: theme.font.xs, color: theme.palette.muted },
});
