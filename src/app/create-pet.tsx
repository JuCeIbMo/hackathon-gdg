import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { createPet } from '@/api/pets';
import { uploadNewPhotos } from '@/lib/photos';
import { PetForm } from '@/components/PetForm';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/Button';
import { theme } from '@/theme';

export default function CreatePet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { session, profile, loading } = useAuth();

  useEffect(() => {
    if (!loading) requireAuth(router, session, '/create-pet');
  }, [loading, session, router]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color="#111827" />
        </Pressable>
        <Text style={s.title}>Nueva publicación</Text>
      </View>
      {loading || !session || (session && !profile) ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : profile?.verification_status !== 'verified' ? (
        <EmptyState icon="shield-checkmark-outline" title="Verifica tu cuenta para publicar" hint="Para cuidar a la comunidad y evitar estafas, solo las cuentas verificadas pueden publicar. Tu verificación aún no está aprobada.">
          <View style={{ marginTop: 12 }}><Button variant="outline" label="Volver" onPress={back} /></View>
        </EmptyState>
      ) : (
        <PetForm
          onSubmit={async (values, photos) => {
            const urls = await uploadNewPhotos(photos, session.user.id);
            const pet = await createPet(values, urls);
            qc.invalidateQueries({ queryKey: ['pets'] });
            qc.invalidateQueries({ queryKey: ['my-pets'] });
            router.replace(`/pet/${pet.id}` as any);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAF9' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: '#111827' },
});
