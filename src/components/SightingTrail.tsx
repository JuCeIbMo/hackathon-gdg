import { Linking, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getSightingContact } from '@/api/sightings';
import { Button } from '@/components/Button';
import { petContactMessage, whatsappUrl } from '@/lib/contact';
import { Image } from 'expo-image';
import { PetMap } from '@/components/PetMap';
import { buildTrail, confidenceLabel } from '@/lib/trail';
import { timeAgo } from '@/lib/time';
import { theme } from '@/theme';
import type { Pin } from '@/lib/mapPins';
import type { Sighting } from '@/types';

const MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
const BADGE: Record<string, string> = { 'Coincidencia alta': '#16A34A', 'Coincidencia media': '#CA8A04', 'Coincidencia baja': theme.palette.inkSoft };

/** Mini-mapa con marcadores numerados + polilínea cronológica, y la línea de tiempo. */
function ContactButton({ sightingId, petName }: { sightingId: string; petName: string }) {
  const { data: phone } = useQuery({ queryKey: ['sighting-contact', sightingId], queryFn: () => getSightingContact(sightingId) });
  const url = phone ? whatsappUrl(phone, petContactMessage(petName)) : null;
  if (!url) return null;
  return <Button variant="whatsapp" icon="logo-whatsapp" label="Contactar" onPress={() => Linking.openURL(url)} />;
}

export function SightingTrail({ petId, petName, isOwner, sightings }: { petId: string; petName: string; isOwner?: boolean; sightings: Sighting[] }) {
  if (sightings.length === 0) {
    return <Text style={s.empty}>Aún nadie lo reportó. Si lo ves, toca &quot;Lo vi aquí&quot;.</Text>;
  }
  const trail = buildTrail(sightings);
  const pins: Pin[] = trail.map((t) => ({
    id: `trail-${t.order}`, kind: 'sighting', lat: t.lat, lng: t.lng, petId, title: `Avistamiento ${t.order}`, photo: null, label: String(t.order),
  }));
  const last = trail[trail.length - 1];
  // Línea de tiempo: del más reciente al más antiguo, conservando el número del rastro.
  const items = [...sightings]
    .sort((a, b) => new Date(a.seen_at).getTime() - new Date(b.seen_at).getTime())
    .map((x, i) => ({ ...x, order: i + 1 }))
    .reverse();

  return (
    <View style={{ gap: 12 }}>
      {MAPS_KEY ? (
        <View style={s.map}>
          <PetMap pins={pins} center={{ lat: last.lat, lng: last.lng }} zoom={14} onPinPress={() => {}} polyline={trail.map((t) => ({ lat: t.lat, lng: t.lng }))} />
        </View>
      ) : null}
      {items.map((it) => {
        const label = confidenceLabel(it.ai_confidence);
        return (
          <View key={it.id} style={s.item}>
            <View style={s.num}><Text style={s.numText}>{it.order}</Text></View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.when}>{timeAgo(it.seen_at)}{it.reporter_name ? ` · ${it.reporter_name}` : ''}</Text>
              {it.note ? <Text style={s.note}>{it.note}</Text> : null}
              {label ? (
                <View style={[s.badge, { backgroundColor: BADGE[label] }]}><Text style={s.badgeText}>{label}</Text></View>
              ) : null}
              {isOwner ? <ContactButton sightingId={it.id} petName={petName} /> : null}
            </View>
            {it.photo_url ? <Image source={{ uri: it.photo_url }} style={s.photo} contentFit="cover" /> : null}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { fontSize: 14, color: theme.palette.inkSoft },
  map: { height: 220, borderRadius: 14, overflow: 'hidden', backgroundColor: theme.palette.line },
  item: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: theme.palette.line, padding: 12 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.colors.sighting, alignItems: 'center', justifyContent: 'center' },
  numText: { fontWeight: '800', color: theme.palette.ink, fontSize: 13 },
  when: { fontSize: 14, fontWeight: '700', color: theme.palette.ink },
  note: { fontSize: 14, color: theme.palette.ink },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  photo: { width: 56, height: 56, borderRadius: 10 },
});
