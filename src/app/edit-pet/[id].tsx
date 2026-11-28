import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { getPetCard, updatePet } from '@/api/pets';
import { processPet } from '@/api/ai';
import { uploadNewPhotos } from '@/lib/photos';
import { PetForm } from '@/components/PetForm';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/Button';
import { theme } from '@/theme';
import type { PetFormValues } from '@/lib/petForm';

export default function EditPet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { session, loading } = useAuth();
  const pet = useQuery({ queryKey: ['pet', id], queryFn: () => getPetCard(id) });

  useEffect(() => {
    if (!loading) requireAuth(router, session, `/edit-pet/${id}`);
  }, [loading, session, router, id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace(`/pet/${id}` as any));
  const p = pet.data;
  const notAllowed = !!p && !!session && p.owner_id !== session.user.id;

  const initial = p ? ({
    name: p.name, species: p.species, status: p.status === 'resolved' ? undefined : p.status,
    description: p.description, location_text: p.location_text, contact_phone: p.contact_phone,
    breed: p.breed ?? undefined, age: p.age ?? undefined, gender: p.gender ?? undefined,
    size: p.size ?? undefined, lat: p.lat ?? undefined, lng: p.lng ?? undefined,
    contact_phone2: p.contact_phone2 ?? undefined, contact_email: p.contact_email ?? undefined,
    instagram: p.instagram ?? undefined, facebook: p.facebook ?? undefined, photos: p.photos,
  } as Partial<PetFormValues> & { photos: string[] }) : undefined;

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
        </Pressable>
        <Text style={s.title}>Editar publicación</Text>
      </View>
      {loading || pet.isLoading || !session ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : !p || notAllowed ? (
        <EmptyState icon="lock-closed-outline" title="No puedes editar esta publicación" hint="Solo quien la publicó puede modificarla.">
          <View style={{ marginTop: 12 }}><Button variant="outline" label="Volver" onPress={back} /></View>
        </EmptyState>
      ) : (
        <PetForm
          initial={initial}
          submitLabel="Guardar cambios"
          onSubmit={async (values, photos) => {
            const urls = await uploadNewPhotos(photos, session.user.id);
            await updatePet(id, values, urls);
            void processPet(id);
            qc.invalidateQueries({ queryKey: ['pets'] });
            qc.invalidateQueries({ queryKey: ['my-pets'] });
            qc.invalidateQueries({ queryKey: ['pet', id] });
            router.replace(`/pet/${id}` as any);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
});
