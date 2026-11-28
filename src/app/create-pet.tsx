import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { createPet } from '@/api/pets';
import { describePet, processPet } from '@/api/ai';
import { AI_MAX_IMAGES } from '@/lib/constants';
import { photoToAiImage, uploadNewPhotos } from '@/lib/photos';
import { aiDraft } from '@/state/aiDraft';
import type { AiDescription } from '@/types';
import { Toast } from '@/components/Toast';
import { PetForm } from '@/components/PetForm';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/Button';
import { VerificationAction } from '@/components/VerificationAction';
import { theme } from '@/theme';

export default function CreatePet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { session, profile, loading } = useAuth();

  // Si viene de "Publicar como encontrada" (ai-match), precargamos fotos y descriptor.
  const [draft] = useState(() => aiDraft.get());
  const [ai, setAi] = useState<AiDescription | null>(draft?.ai ?? null);
  const [analyzing, setAnalyzing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'error' | 'info' } | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const run = useRef(0);
  useEffect(() => () => aiDraft.clear(), []);

  async function analyze(photos: string[]) {
    const id = ++run.current;
    setAnalyzing(true);
    try {
      const images = await Promise.all(photos.slice(0, AI_MAX_IMAGES).map(photoToAiImage));
      const result = await describePet(images);
      if (id !== run.current) return;
      setAi(result);
      setToast({ msg: '✨ Listo: revisa los datos que sugirió la IA y corrige lo que haga falta.', tone: 'info' });
    } catch {
      if (id !== run.current) return;
      setToast({ msg: 'No pudimos analizar la foto, completa los datos', tone: 'error' });
    } finally {
      if (id === run.current) setAnalyzing(false);
    }
  }

  useEffect(() => {
    if (!loading) requireAuth(router, session, '/create-pet');
  }, [loading, session, router]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
        </Pressable>
        <Text style={s.title}>Nueva publicación</Text>
      </View>
      {loading || !session || (session && !profile) ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : profile?.verification_status !== 'verified' ? (
        <EmptyState icon="shield-checkmark-outline" title="Verifica tu cuenta para publicar" hint="Para cuidar a la comunidad y evitar estafas, solo las cuentas verificadas pueden publicar. Tu verificación aún no está aprobada.">
          <View style={{ marginTop: 12, gap: 10 }}>
            <VerificationAction />
            <Button variant="outline" label="Volver" onPress={back} />
          </View>
        </EmptyState>
      ) : (
        <>
        {analyzing && (
          <View style={s.analyzing} accessibilityRole="progressbar">
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={s.analyzingText}>✨ Analizando foto…</Text>
          </View>
        )}
        <PetForm
          initial={draft ? { status: 'found', photos: draft.photos } : undefined}
          aiResult={ai}
          onFirstPhotos={analyze}
          onSubmit={async (values, photos) => {
            const urls = await uploadNewPhotos(photos, session.user.id);
            const pet = await createPet(values, urls, ai);
            aiDraft.clear();
            void processPet(pet.id);
            qc.invalidateQueries({ queryKey: ['pets'] });
            qc.invalidateQueries({ queryKey: ['my-pets'] });
            router.replace(`/pet/${pet.id}?nuevo=1` as any);
          }}
        />
        </>
      )}
      <Toast message={toast?.msg ?? null} tone={toast?.tone} onHide={hideToast} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  analyzing: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginHorizontal: 16, marginTop: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: '#FFF1E8', borderWidth: 1, borderColor: '#FFD8BF' },
  analyzingText: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
});
