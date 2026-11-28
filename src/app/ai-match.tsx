import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { reportFound, searchMatches, type SearchResponse } from '@/api/ai';
import { Button } from '@/components/Button';
import { Toast } from '@/components/Toast';
import { getCurrentLatLng } from '@/lib/location';
import { petContactMessage, whatsappUrl } from '@/lib/contact';
import { MATCH_THRESHOLD } from '@/lib/constants';
import { reserveTab } from '@/lib/openExternal';
import { photoToAiImage } from '@/lib/photos';
import { aiDraft } from '@/state/aiDraft';
import { aiSearch } from '@/state/aiSearch';
import { theme } from '@/theme';
import type { SearchResult } from '@/types';

type Img = { base64: string; mimeType: string };

function Searching({ uri }: { uri: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const ring = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
  };
  return (
    <View style={s.searching} accessibilityRole="progressbar">
      <View style={s.pulseWrap}>
        <Animated.View style={[s.ring, ring]} />
        <Image source={{ uri }} style={s.searchPhoto} contentFit="cover" />
      </View>
      <Text style={s.searchingText}>Buscando entre las mascotas perdidas…</Text>
      <Text style={s.searchingHint}>Comparamos tu foto con las publicaciones activas.</Text>
    </View>
  );
}

function ResultCard({ r, uri, busy, onContact }: { r: SearchResult; uri: string; busy: boolean; onContact: () => void }) {
  const high = r.score >= MATCH_THRESHOLD;
  return (
    <View style={s.card}>
      <View style={s.photos}>
        <View style={s.photoCol}>
          <Image source={{ uri }} style={s.photo} contentFit="cover" />
          <Text style={s.photoLabel}>Tu foto</Text>
        </View>
        <Ionicons name="swap-horizontal" size={22} color={theme.palette.muted} />
        <View style={s.photoCol}>
          <Image source={{ uri: r.pet.cover_url ?? undefined }} style={s.photo} contentFit="cover" />
          <Text style={s.photoLabel} numberOfLines={1}>{r.pet.name}</Text>
        </View>
      </View>
      <View style={s.scoreRow}>
        <Text style={[s.score, { color: high ? theme.colors.found : '#A16207' }]}>{r.score}%</Text>
        {high && (
          <View style={s.chip}>
            <Ionicons name="checkmark-circle" size={14} color={theme.colors.found} />
            <Text style={s.chipText}>Coincidencia alta</Text>
          </View>
        )}
      </View>
      <Text style={s.petLine}>{r.pet.name} · {r.pet.location_text}</Text>
      {r.reasons.length > 0 && (
        <View style={s.reasons}>
          {r.reasons.map((x, i) => (
            <Text key={i} style={s.reason}>{'•  '}{x}</Text>
          ))}
        </View>
      )}
      <Button variant="whatsapp" icon="logo-whatsapp" label="Contactar al dueño" onPress={onContact} busy={busy} />
    </View>
  );
}

export default function AiMatch() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const restored = useRef(aiSearch.get()).current;
  const [uri, setUri] = useState<string | null>(restored?.uri ?? null);
  const [image, setImage] = useState<Img | null>(restored?.image ?? null);
  const [res, setRes] = useState<SearchResponse | null>(restored?.response ?? null);
  const [loading, setLoading] = useState(false);
  const [contacting, setContacting] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'error' | 'info' } | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function search(pickedUri: string) {
    setUri(pickedUri);
    setRes(null);
    setLoading(true);
    try {
      const img = await photoToAiImage(pickedUri);
      setImage(img);
      const response = await searchMatches(img);
      setRes(response);
      aiSearch.set({ uri: pickedUri, image: img, response });
    } catch {
      setUri(null);
      setToast({ msg: 'No pudimos analizar la foto. Intenta de nuevo.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }

  async function fromGallery() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!r.canceled) await search(r.assets[0].uri);
  }

  async function fromCamera() {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setToast({ msg: 'Necesitamos permiso para usar la cámara.', tone: 'error' });
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!r.canceled) await search(r.assets[0].uri);
    } catch {
      setToast({ msg: 'No pudimos abrir la cámara. Prueba con la galería.', tone: 'error' });
    }
  }

  async function contact(r: SearchResult) {
    if (!image) return;
    if (!requireAuth(router, session, '/ai-match')) return;
    const open = reserveTab(); // dentro del gesto, antes de cualquier await
    setContacting(r.pet.id);
    try {
      const pos = await Promise.race([getCurrentLatLng(), new Promise<null>((ok) => setTimeout(() => ok(null), 4000))]);
      const matchId = await reportFound({
        lost_pet_id: r.pet.id, score: r.score, reasons: r.reasons, image,
        ...(pos ? { lat: pos.lat, lng: pos.lng } : {}),
      });
      open(whatsappUrl(r.pet.contact_phone, petContactMessage(r.pet.name)));
      router.push(`/match/${matchId}` as any);
    } catch {
      open(null);
      setToast({ msg: 'No pudimos avisar al dueño. Intenta de nuevo.', tone: 'error' });
    } finally {
      setContacting(null);
    }
  }

  function publishFound() {
    if (!uri) return;
    aiDraft.set({ photos: [uri], ai: res?.description ?? null });
    router.push('/create-pet' as any);
  }

  const results = res?.results ?? [];
  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
        </Pressable>
        <Text style={s.title}>Buscar con IA</Text>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {loading && uri ? (
          <Searching uri={uri} />
        ) : !res ? (
          <View style={s.intro}>
            <View style={s.hero}><Ionicons name="sparkles" size={34} color={theme.colors.primary} /></View>
            <Text style={s.introTitle}>¿Encontraste un perrito perdido?</Text>
            <Text style={s.introText}>
              Tómale una fotografía y buscamos entre las mascotas perdidas de Tarija si alguien lo está buscando.
            </Text>
            <View style={s.buttons}>
              <Button icon="camera" label="Tomar fotografía" onPress={fromCamera} />
              <Button variant="outline" icon="images-outline" label="Elegir de galería" onPress={fromGallery} />
            </View>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {results.length === 0 ? (
              <View style={s.empty}>
                <Ionicons name="search-outline" size={34} color={theme.palette.muted} />
                <Text style={s.emptyTitle}>No encontramos coincidencias entre las mascotas perdidas</Text>
                <Text style={s.emptyHint}>Si lo publicas como encontrado, su familia podrá verlo.</Text>
              </View>
            ) : (
              <Text style={s.found}>{results.length === 1 ? 'Encontramos 1 posible coincidencia' : `Encontramos ${results.length} posibles coincidencias`}</Text>
            )}
            {results.map((r) => (
              <ResultCard key={r.pet.id} r={r} uri={uri!} busy={contacting === r.pet.id} onContact={() => contact(r)} />
            ))}
            <Button icon="add-circle-outline" label="Publicar como encontrada" onPress={publishFound} variant={results.length ? 'outline' : 'primary'} />
            <Button variant="ghost" icon="refresh" label="Buscar con otra foto" onPress={() => { aiSearch.clear(); setRes(null); setUri(null); }} />
          </View>
        )}
      </ScrollView>
      <Toast message={toast?.msg ?? null} tone={toast?.tone} onHide={hideToast} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  content: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 520, alignSelf: 'center' },
  intro: { alignItems: 'center', gap: 12, paddingTop: 24 },
  hero: { width: 84, height: 84, borderRadius: 42, backgroundColor: '#FFF1E8', alignItems: 'center', justifyContent: 'center' },
  introTitle: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, textAlign: 'center' },
  introText: { fontSize: 15, color: theme.palette.inkSoft, textAlign: 'center', lineHeight: 22 },
  buttons: { alignSelf: 'stretch', gap: 10, marginTop: 12 },
  searching: { alignItems: 'center', gap: 12, paddingTop: 48 },
  pulseWrap: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  ring: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 3, borderColor: theme.colors.primary },
  searchPhoto: { width: 140, height: 140, borderRadius: 70, borderWidth: 4, borderColor: theme.colors.primary },
  searchingText: { fontSize: 18, fontWeight: '800', color: theme.colors.primary, textAlign: 'center' },
  searchingHint: { fontSize: 14, color: theme.palette.inkSoft, textAlign: 'center' },
  found: { fontFamily: theme.fontFamily.display, fontSize: 16, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  card: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: theme.palette.line, padding: 14, gap: 10 },
  photos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  photoCol: { flex: 1, gap: 4 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: theme.palette.line },
  photoLabel: { fontSize: 12, color: theme.palette.inkSoft, textAlign: 'center', fontWeight: '600' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  score: { fontSize: 48, fontWeight: '900', letterSpacing: -1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.palette.foundSoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  chipText: { fontSize: 13, fontWeight: '700', color: theme.colors.found },
  petLine: { fontFamily: theme.fontFamily.display, fontSize: 15, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  reasons: { gap: 4 },
  reason: { fontSize: 14, color: theme.palette.ink, lineHeight: 20 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  emptyTitle: { fontFamily: theme.fontFamily.display, fontSize: 17, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, textAlign: 'center' },
  emptyHint: { fontSize: 14, color: theme.palette.inkSoft, textAlign: 'center' },
});
