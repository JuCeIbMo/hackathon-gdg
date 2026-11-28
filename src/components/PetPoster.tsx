import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { PetCard } from '@/types';
import { SPECIES_LABEL, STATUS_COLOR } from '@/lib/labels';
import { formatDistance } from '@/lib/geo';
import { petContactMessage, whatsappUrl } from '@/lib/contact';
import { timeAgo } from '@/lib/time';
import { ShareButton } from '@/components/ui/ShareButton';
import { theme } from '@/theme';

const TITLE = { lost: 'SE BUSCA', found: 'ENCONTRADA', adoption: 'EN ADOPCIÓN', resolved: 'RESUELTA' } as const;

type Props = { pet: PetCard; distanceKm?: number; onClose: () => void; onOpen: () => void };

/** Cartel de "Se busca" / "Encontrada" con foto, datos clave y contacto directo. Se muestra al tocar un pin. */
export function PetPoster({ pet, distanceKm, onClose, onOpen }: Props) {
  const color = STATUS_COLOR[pet.status];
  const wa = whatsappUrl(pet.contact_phone, petContactMessage(pet.name));
  const details = [SPECIES_LABEL[pet.species], pet.breed, pet.age].filter(Boolean).join(' · ');
  return (
    <View style={s.poster}>
      <View style={s.top}>
        <Text style={[s.title, { color }]}>{TITLE[pet.status]}</Text>
        <Pressable onPress={onClose} accessibilityLabel="Cerrar cartel" hitSlop={12}>
          <Ionicons name="close" size={24} color={theme.palette.ink} />
        </Pressable>
      </View>
      <Pressable onPress={onOpen} style={s.row} accessibilityRole="link">
        {pet.cover_url ? (
          <Image source={{ uri: pet.cover_url }} style={s.photo} contentFit="cover" />
        ) : (
          <View style={[s.photo, s.noPhoto]}>
            <Ionicons name="paw" size={40} color="#E5D8CC" />
          </View>
        )}
        <View style={s.info}>
          <Text style={s.name} numberOfLines={1}>{pet.name}</Text>
          <Text style={s.line}>{details}</Text>
          <Text style={s.line} numberOfLines={2}>{pet.location_text}</Text>
          <Text style={s.when}>
            {distanceKm !== undefined ? `${formatDistance(distanceKm)} · ` : ''}{timeAgo(pet.created_at)}
          </Text>
          {pet.owner_verified && (
            <View style={s.verified}>
              <Ionicons name="checkmark-circle" size={14} color={theme.colors.found} />
              <Text style={s.verifiedText}>Verificado</Text>
            </View>
          )}
        </View>
      </Pressable>
      <View style={s.btns}>
        {wa && (
          <Pressable style={[s.btn, { backgroundColor: theme.colors.found }]} onPress={() => Linking.openURL(wa)} accessibilityRole="button">
            <Ionicons name="logo-whatsapp" size={18} color="#fff" />
            <Text style={s.btnText}>WhatsApp</Text>
          </Pressable>
        )}
        <ShareButton pet={pet} />
        <Pressable style={[s.btn, { backgroundColor: theme.palette.ink }]} onPress={onOpen} accessibilityRole="button">
          <Text style={s.btnText}>Ver todo</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  poster: { backgroundColor: '#FFFBEA', borderWidth: 3, borderColor: theme.palette.ink, borderRadius: 8, padding: 12, gap: 10 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 32, fontWeight: '700', letterSpacing: -1 },
  row: { flexDirection: 'row', gap: 12 },
  photo: { width: 128, height: 128, borderWidth: 2, borderColor: theme.palette.ink, backgroundColor: '#F3EBE2' },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  name: { fontFamily: theme.fontFamily.display, fontSize: 26, fontWeight: '700', color: theme.palette.ink },
  line: { fontSize: theme.font.sm, color: theme.palette.inkSoft, lineHeight: 18 },
  when: { fontSize: theme.font.sm, fontWeight: '700', color: theme.palette.ink, marginTop: 2 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  verifiedText: { fontSize: theme.font.xs, fontWeight: '700', color: '#15803D' },
  btns: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: theme.font.md },
});
