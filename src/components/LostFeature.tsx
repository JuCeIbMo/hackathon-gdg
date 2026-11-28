import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { RibbonBanner } from '@/components/ui/Ribbon';
import { SPECIES_LABEL } from '@/lib/labels';
import { formatDistance } from '@/lib/geo';
import { timeAgo } from '@/lib/time';
import { theme } from '@/theme';
import type { PetCard } from '@/types';

type Props = { pet: PetCard; distanceKm?: number; othersLost: number };

/**
 * La búsqueda más cercana, a todo el ancho: foto con la cinta «SE BUSCA», nombre grande,
 * distancia y la acción del vecino («Lo vi aquí») sin tener que entrar a la ficha.
 */
export function LostFeature({ pet, distanceKm, othersLost }: Props) {
  const router = useRouter();
  const open = () => router.push(`/pet/${pet.id}` as any);
  return (
    <View style={s.wrap}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Ver la ficha de ${pet.name}`} onPress={open}>
        <View style={s.photoWrap}>
          {pet.cover_url ? (
            <Image source={{ uri: pet.cover_url }} style={s.photo} contentFit="cover" transition={250} />
          ) : (
            <View style={[s.photo, s.noPhoto]}>
              <Ionicons name="paw" size={64} color={theme.palette.line} />
            </View>
          )}
          <View style={s.banner}>
            <RibbonBanner label="Se busca" color={theme.colors.lost} size="lg" />
          </View>
          {distanceKm !== undefined && (
            <View style={s.dist}>
              <Text style={s.distNum}>{formatDistance(distanceKm)}</Text>
              <Text style={s.distLabel}>de ti</Text>
            </View>
          )}
        </View>
        <View style={s.text}>
          <Text style={s.name} numberOfLines={1}>{pet.name}</Text>
          <Text style={s.meta} numberOfLines={2}>
            {SPECIES_LABEL[pet.species]}
            {pet.breed ? ` ${pet.breed.toLowerCase()}` : ''} · se perdió {timeAgo(pet.created_at)} en{' '}
            <Text style={s.place}>{pet.location_text}</Text>
          </Text>
        </View>
      </Pressable>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/pet/${pet.id}?avistamiento=1` as any)}
          style={({ pressed }) => [s.btn, s.primary, pressed && s.pressed]}
        >
          <Ionicons name="eye" size={20} color="#fff" />
          <Text style={s.primaryText}>Lo vi aquí</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/map' as any)}
          style={({ pressed }) => [s.btn, s.secondary, pressed && s.pressed]}
        >
          <Ionicons name="map-outline" size={20} color={theme.palette.ink} />
          <Text style={s.secondaryText}>Ver mapa</Text>
        </Pressable>
      </View>
      {othersLost > 0 && (
        <Text style={s.more}>
          y {othersLost} {othersLost === 1 ? 'mascota más se busca' : 'mascotas más se buscan'} en Tarija
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 16, gap: 12 },
  photoWrap: { position: 'relative' },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: theme.palette.wash },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  banner: { position: 'absolute', left: 0, bottom: 16 },
  dist: { position: 'absolute', right: 0, top: 0, backgroundColor: theme.palette.ink, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'flex-end' },
  distNum: { fontFamily: theme.fontFamily.display, fontSize: 24, lineHeight: 26, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  distLabel: { fontSize: theme.font.xs, fontWeight: '700', color: '#fff' },
  text: { marginTop: 12, gap: 4 },
  name: { fontFamily: theme.fontFamily.display, fontSize: 46, lineHeight: 48, fontWeight: '800', color: theme.palette.ink, letterSpacing: -1.6 },
  meta: { fontSize: theme.font.md, lineHeight: 22, color: theme.palette.inkSoft },
  place: { fontWeight: '700', color: theme.palette.ink },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: theme.radius.lg },
  primary: { backgroundColor: theme.colors.primary },
  primaryText: { color: '#fff', fontSize: theme.font.lg, fontWeight: '800' },
  secondary: { borderWidth: 2, borderColor: theme.palette.ink },
  secondaryText: { color: theme.palette.ink, fontSize: theme.font.md, fontWeight: '800' },
  pressed: { transform: [{ scale: 0.98 }] },
  more: { fontSize: theme.font.sm, color: theme.palette.muted },
});
