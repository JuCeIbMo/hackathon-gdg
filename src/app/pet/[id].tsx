import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPetCard, deletePet, resolvePet } from '@/api/pets';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { ModalSheet } from '@/components/ModalSheet';
import { ResolveDialog } from '@/components/ResolveDialog';
import { EmptyState } from '@/components/EmptyState';
import { RibbonBanner } from '@/components/ui/Ribbon';
import { SightingForm } from '@/components/SightingForm';
import { SightingTrail } from '@/components/SightingTrail';
import { listSightings } from '@/api/sightings';
import { listMatchesForPet } from '@/api/matches';
import { mapsUrl, petContactMessage, whatsappUrl } from '@/lib/contact';
import { SPECIES_LABEL, STATUS_COLOR, STATUS_LABEL } from '@/lib/labels';
import { timeAgo } from '@/lib/time';
import { theme } from '@/theme';
import type { ResolutionType } from '@/types';

const BANNER: Record<string, string> = {
  lost: 'Se busca',
  found: 'Encontrada',
  adoption: 'En adopción',
  resolved: '¡Volvió a casa!',
};

const GENDER = { male: 'Macho', female: 'Hembra', unknown: 'Sin especificar' } as const;
const SIZE = { small: 'Pequeño', medium: 'Mediano', large: 'Grande' } as const;

export default function PetDetail() {
  const { id, avistamiento, nuevo } = useLocalSearchParams<{ id: string; avistamiento?: string; nuevo?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { session } = useAuth();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [sheet, setSheet] = useState<null | 'resolve' | 'delete' | 'sighting'>(
    // Desde «Lo vi aquí» en Inicio se llega con el formulario de avistamiento ya abierto.
    avistamiento === '1' ? 'sighting' : null,
  );
  const [bannerClosed, setBannerClosed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const pet = useQuery({ queryKey: ['pet', id], queryFn: () => getPetCard(id) });
  const sightings = useQuery({ queryKey: ['sightings', id], queryFn: () => listSightings(id), enabled: pet.data?.status === 'lost' });
  const isOwnerEarly = !!session && pet.data?.owner_id === session.user.id;
  const matches = useQuery({ queryKey: ['pet-matches', id], queryFn: () => listMatchesForPet(id), enabled: isOwnerEarly && pet.data?.status === 'lost' });
  const resolve = useMutation({
    mutationFn: (r: ResolutionType) => resolvePet(id, r),
    onSuccess: () => {
      setSheet(null);
      qc.invalidateQueries();
      flash('¡Qué buena noticia! Publicación marcada como resuelta.');
    },
    onError: () => { setSheet(null); flash('No pudimos marcarla como resuelta.'); },
  });
  const remove = useMutation({
    mutationFn: () => deletePet(id),
    onSuccess: () => { setSheet(null); qc.invalidateQueries(); router.replace('/'); },
    onError: () => { setSheet(null); flash('No pudimos borrar la publicación.'); },
  });

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  }
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (pet.isLoading) return <View style={s.root}><Stack.Screen options={{ headerShown: false }} /></View>;
  const p = pet.data;
  if (!p) {
    return (
      <View style={[s.root, { paddingTop: insets.top + 40 }]}>
        <EmptyState icon="search-outline" title="No encontramos esta publicación" hint="Puede que ya no esté disponible.">
          <View style={{ marginTop: 12 }}><Button label="Volver al inicio" onPress={() => router.replace('/')} /></View>
        </EmptyState>
      </View>
    );
  }

  const isOwner = session?.user.id === p.owner_id;
  const resolved = p.status === 'resolved';
  const wa = whatsappUrl(p.contact_phone, petContactMessage(p.name));
  const photos = p.photos.slice(0, 4);
  const link = typeof window !== 'undefined' ? `${window.location.origin}/pet/${p.id}` : `roquito://pet/${p.id}`;

  const petName = p.name;
  async function share() {
    const text = `${petName} en Roquito`;
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && (navigator as any).share) {
          await (navigator as any).share({ title: text, text, url: link });
        } else {
          await navigator.clipboard.writeText(link);
          flash('Enlace copiado');
        }
      } else {
        await Share.share({ message: `${text}\n${link}` });
      }
    } catch {
      /* el usuario canceló */
    }
  }

  const showBanner = isOwner && !!nuevo && !bannerClosed;
  const shareWa = `https://wa.me/?text=${encodeURIComponent(`${STATUS_LABEL[p.status]}: ${p.name} en ${p.location_text}. Ayúdanos a difundir 🐾 ${link}`)}`;

  const rows: [string, string | null][] = [
    ['Especie', SPECIES_LABEL[p.species]],
    ['Raza', p.breed],
    ['Edad', p.age],
    ['Sexo', p.gender ? GENDER[p.gender] : null],
    ['Tamaño', p.size ? SIZE[p.size] : null],
  ];

  // Barra fija con la acción principal: el vecino ve "Lo vi aquí" sin tener que bajar.
  const canSight = p.status === 'lost' && !isOwner;
  const hasBar = !resolved && !isOwner && (canSight || !!wa);

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: hasBar ? 120 : 40 }}>
        <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} style={s.gallery}>
          {photos.length > 0 && width > 0 ? (
            <ScrollView
              horizontal pagingEnabled showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {photos.map((u) => (
                <Image key={u} source={{ uri: u }} style={{ width, height: 360 }} contentFit="cover" />
              ))}
            </ScrollView>
          ) : (
            <View style={[s.noPhoto]}><Ionicons name="paw" size={64} color={theme.palette.line} /></View>
          )}
          {photos.length > 1 && (
            <View style={s.dots}>
              {photos.map((u, i) => <View key={u} style={[s.dot, i === index && s.dotActive]} />)}
            </View>
          )}
          <Pressable accessibilityLabel="Volver" onPress={goBack} style={[s.back, { top: insets.top + 10 }]}>
            <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
          </Pressable>
          <View style={s.banner}>
            <RibbonBanner label={BANNER[p.status]} color={STATUS_COLOR[p.status]} size="lg" />
          </View>
        </View>

        <View style={s.content}>
          {showBanner && (
            <View style={s.shareBanner}>
              <Pressable accessibilityLabel="Cerrar" onPress={() => setBannerClosed(true)} style={s.bannerClose}>
                <Ionicons name="close" size={18} color={theme.palette.inkSoft} />
              </Pressable>
              <Text style={s.bannerTitle}>¡Publicado! Compártelo para que más vecinos lo vean</Text>
              <Button variant="whatsapp" icon="logo-whatsapp" label="Compartir por WhatsApp" onPress={() => Linking.openURL(shareWa)} />
              <Button variant="outline" icon="share-social-outline" label="Compartir publicación" onPress={share} />
            </View>
          )}
          <Text style={s.time}>
            {STATUS_LABEL[p.status]} · publicado {timeAgo(p.created_at)}
          </Text>
          <Text style={s.name}>{p.name}</Text>
          <View style={s.line}>
            <Ionicons name="location" size={16} color={theme.colors.primary} />
            <Text style={s.lineText}>{p.location_text}</Text>
          </View>
          <View style={s.line}>
            <Ionicons name="person-circle-outline" size={18} color={theme.palette.inkSoft} />
            <Text style={s.lineText}>Publicado por {p.owner_name}</Text>
            {p.owner_verified && (
              <View style={s.verified}>
                <Ionicons name="checkmark-circle" size={14} color={theme.colors.found} />
                <Text style={s.verifiedText}>Verificado</Text>
              </View>
            )}
          </View>

          <View style={s.card}>
            {rows.filter(([, v]) => v).map(([k, v], i, arr) => (
              <View key={k} style={[s.infoRow, i < arr.length - 1 && s.infoDivider]}>
                <Text style={s.infoKey}>{k}</Text>
                <Text style={s.infoVal}>{v}</Text>
              </View>
            ))}
          </View>

          <Text style={s.section}>Descripción</Text>
          <Text style={s.desc}>{p.description}</Text>

          {!resolved && (
            <>
              <Text style={s.section}>Contacto</Text>
              <View style={s.card}>
                <ContactRow icon="call" text={p.contact_phone} />
                {p.contact_phone2 && <ContactRow icon="call-outline" text={p.contact_phone2} />}
                {p.contact_email && <ContactRow icon="mail-outline" text={p.contact_email} />}
                {p.instagram && <ContactRow icon="logo-instagram" text={p.instagram} />}
                {p.facebook && <ContactRow icon="logo-facebook" text={p.facebook} />}
              </View>
            </>
          )}

          {isOwner && p.status === 'lost' && (
            <>
              <Text style={s.section}>Posibles coincidencias ({matches.data?.length ?? 0})</Text>
              {(matches.data ?? []).length === 0 ? (
                <Text style={s.desc}>Aún no hay coincidencias. Te avisaremos cuando alguien reporte una mascota parecida.</Text>
              ) : (
                <View style={s.card}>
                  {matches.data!.map((m, i, arr) => (
                    <Pressable key={m.id} accessibilityRole="button" onPress={() => router.push(`/match/${m.id}` as any)} style={[s.matchRow, i < arr.length - 1 && s.infoDivider]}>
                      {m.photo ? <Image source={{ uri: m.photo }} style={s.matchPhoto} contentFit="cover" /> : <View style={[s.matchPhoto, s.noPhotoSmall]}><Ionicons name="paw" size={22} color={theme.palette.line} /></View>}
                      <View style={{ flex: 1 }}>
                        <Text style={s.infoVal}>{m.score}% de coincidencia</Text>
                        <Text style={s.lineText}>{m.status === 'confirmed' ? 'Confirmada' : 'Por revisar'}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={theme.palette.inkSoft} />
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}

          {p.status === 'lost' && (
            <>
              <Text style={s.section}>Avistamientos</Text>
              <SightingTrail petId={p.id} petName={p.name} isOwner={isOwner} sightings={sightings.data ?? []} />
            </>
          )}

          <View style={s.actions}>
            <Button variant="outline" icon="share-social-outline" label="Compartir publicación" onPress={share} />
            {p.lat !== null && p.lng !== null && (
              <Button variant="outline" icon="map-outline" label="Ver ubicación en Google Maps" onPress={() => Linking.openURL(mapsUrl(p.lat as number, p.lng as number))} />
            )}
          </View>

          {isOwner && (
            <View style={s.owner}>
              <Text style={s.section}>Tu publicación</Text>
              <Button variant="primary" icon="create-outline" label="Editar" onPress={() => router.push(`/edit-pet/${p.id}` as any)} />
              {!resolved && <Button variant="outline" icon="checkmark-done" label="Marcar como resuelta" onPress={() => setSheet('resolve')} />}
              <Button variant="danger" icon="trash-outline" label="Borrar" onPress={() => setSheet('delete')} />
            </View>
          )}
        </View>
      </ScrollView>

      {hasBar && (
        <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
          {canSight && (
            <View style={{ flex: 1 }}>
              <Button variant="primary" icon="eye" label="Lo vi aquí" onPress={() => setSheet('sighting')} />
            </View>
          )}
          {wa && (
            <View style={{ flex: 1 }}>
              <Button variant="whatsapp" icon="logo-whatsapp" label={canSight ? 'WhatsApp' : 'Contactar por WhatsApp'} onPress={() => Linking.openURL(wa)} />
            </View>
          )}
        </View>
      )}

      {notice && (
        <View style={[s.toast, { bottom: insets.bottom + (hasBar ? 96 : 24) }]} accessibilityLiveRegion="polite">
          <Text style={s.toastText}>{notice}</Text>
        </View>
      )}

      <ModalSheet visible={sheet === 'resolve'} onClose={() => setSheet(null)}>
        <ResolveDialog onResolve={(r) => resolve.mutate(r)} />
      </ModalSheet>
      <ModalSheet visible={sheet === 'sighting'} onClose={() => setSheet(null)}>
        <SightingForm
          petId={p.id}
          petName={p.name}
          petLocation={p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null}
          onCancel={() => setSheet(null)}
          onDone={(msg) => { setSheet(null); qc.invalidateQueries({ queryKey: ['sightings', id] }); flash(msg); }}
        />
      </ModalSheet>
      <ModalSheet visible={sheet === 'delete'} onClose={() => setSheet(null)}>
        <View style={{ gap: 12 }}>
          <Text style={s.dialogTitle}>¿Borrar esta publicación?</Text>
          <Text style={s.dialogText}>Se eliminará {p.name} para siempre. Esta acción no se puede deshacer.</Text>
          <Button variant="danger" label="Sí, borrar" busy={remove.isPending} onPress={() => remove.mutate()} />
          <Button variant="ghost" label="Cancelar" onPress={() => setSheet(null)} />
        </View>
      </ModalSheet>
    </View>
  );
}

function ContactRow({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={s.contactRow}>
      <Ionicons name={icon} size={18} color={theme.colors.primary} />
      <Text style={s.infoVal} selectable>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  gallery: { backgroundColor: theme.palette.wash, width: '100%', maxWidth: 720, alignSelf: 'center' },
  noPhoto: { height: 360, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 28, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotActive: { backgroundColor: '#fff', width: 20 },
  back: { position: 'absolute', left: 14, width: 44, height: 44, borderRadius: theme.radius.lg, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  banner: { position: 'absolute', left: 0, bottom: 20 },
  content: { padding: 20, gap: 10, backgroundColor: theme.palette.canvas, width: '100%', maxWidth: 720, alignSelf: 'center' },
  time: { fontSize: theme.font.sm, fontWeight: '700', color: theme.palette.inkSoft, textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { fontFamily: theme.fontFamily.display, fontSize: 48, lineHeight: 50, fontWeight: '800', color: theme.palette.ink, letterSpacing: -1.8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lineText: { fontSize: theme.font.md, color: theme.palette.inkSoft, flexShrink: 1 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verifiedText: { fontSize: 12, fontWeight: '700', color: theme.colors.found },
  card: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: theme.palette.ink, marginTop: 10 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12 },
  infoDivider: { borderBottomWidth: 1, borderBottomColor: theme.palette.line },
  infoKey: { color: theme.palette.inkSoft, fontSize: theme.font.md },
  infoVal: { color: theme.palette.ink, fontSize: theme.font.md, fontWeight: '700' },
  section: { fontFamily: theme.fontFamily.display, fontSize: theme.font.xl, fontWeight: '800', color: theme.palette.ink, letterSpacing: -0.6, marginTop: 22 },
  desc: { fontSize: theme.font.lg, lineHeight: 26, color: theme.palette.ink, maxWidth: 620 },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  matchPhoto: { width: 56, height: 56, backgroundColor: theme.palette.line },
  noPhotoSmall: { alignItems: 'center', justifyContent: 'center' },
  shareBanner: { gap: 10, padding: 14, borderRadius: theme.radius.lg, backgroundColor: theme.palette.foundSoft, borderWidth: 2, borderColor: theme.colors.found },
  bannerTitle: { fontFamily: theme.fontFamily.display, fontSize: 18, fontWeight: '800', color: theme.palette.ink, paddingRight: 28 },
  bannerClose: { position: 'absolute', top: 8, right: 8, padding: 4, zIndex: 1 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  actions: { gap: 10, marginTop: 14 },
  owner: { gap: 10, marginTop: 10 },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10,
    paddingHorizontal: 16, paddingTop: 12, backgroundColor: theme.palette.surface,
    borderTopWidth: 1, borderTopColor: theme.palette.line, ...theme.shadow.card,
  },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: theme.palette.ink, paddingHorizontal: 18, paddingVertical: 12, borderRadius: theme.radius.lg, maxWidth: '90%' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  dialogTitle: { fontFamily: theme.fontFamily.display, fontSize: 20, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  dialogText: { fontSize: 15, color: theme.palette.inkSoft, lineHeight: 21 },
});
