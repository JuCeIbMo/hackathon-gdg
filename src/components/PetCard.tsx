import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { PetCard as PetCardType } from '@/types';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { formatDistance } from '@/lib/geo';
import { timeAgo } from '@/lib/time';
import { HangingRibbon } from '@/components/ui/Ribbon';
import { theme } from '@/theme';

type Props = { pet: PetCardType; distanceKm?: number };

/**
 * Fila de mascota: foto cuadrada, nombre grande, barrio y tiempo; la cinta de su estado
 * cuelga del borde derecho (como las cintas de los perros en San Roque).
 */
export function PetCard({ pet, distanceKm }: Props) {
  const router = useRouter();
  const color = STATUS_COLOR[pet.status];
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${pet.name}, ${STATUS_LABEL[pet.status]}, ${pet.location_text}`}
      onPress={() => router.push(`/pet/${pet.id}` as any)}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: theme.palette.wash }]}
    >
      {pet.cover_url ? (
        <Image source={{ uri: pet.cover_url }} style={s.photo} contentFit="cover" transition={200} />
      ) : (
        <View style={[s.photo, s.noPhoto]}>
          <Ionicons name="paw" size={30} color={theme.palette.line} />
        </View>
      )}
      <View style={s.body}>
        <Text style={[s.status, { color: color === theme.colors.sighting ? theme.palette.ink : color }]}>
          {STATUS_LABEL[pet.status]} · {SPECIES_LABEL[pet.species]}
        </Text>
        <Text style={s.name} numberOfLines={1}>{pet.name}</Text>
        <Text style={s.meta} numberOfLines={1}>
          {pet.location_text} · {timeAgo(pet.created_at)}
        </Text>
      </View>
      {distanceKm !== undefined && <Text style={s.distance}>{formatDistance(distanceKm)}</Text>}
      <HangingRibbon color={color} width={12} length={34} style={s.ribbon} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 16, paddingRight: 40,
    borderBottomWidth: 1, borderBottomColor: theme.palette.line, backgroundColor: theme.palette.surface,
  },
  photo: { width: 84, height: 84, backgroundColor: theme.palette.wash },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  status: { fontSize: theme.font.xs, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
  name: { fontFamily: theme.fontFamily.display, fontSize: 26, lineHeight: 30, fontWeight: '800', color: theme.palette.ink, letterSpacing: -0.6 },
  meta: { fontSize: theme.font.sm, color: theme.palette.inkSoft },
  distance: { fontFamily: theme.fontFamily.display, fontSize: theme.font.lg, fontWeight: '800', color: theme.palette.ink },
  ribbon: { position: 'absolute', top: 0, right: 14 },
});
