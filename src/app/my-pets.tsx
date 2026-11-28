import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/AuthProvider';
import { listMyPets } from '@/api/pets';
import { PetCard } from '@/components/PetCard';
import { EmptyState } from '@/components/EmptyState';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Button } from '@/components/Button';
import { theme } from '@/theme';

export default function MyPets() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, loading } = useAuth();
  const mine = useQuery({ queryKey: ['my-pets', session?.user.id], queryFn: listMyPets, enabled: !!session });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile' as any));

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
        </Pressable>
        <Text style={s.title}>Mis publicaciones</Text>
      </View>
      {loading || (session && mine.isLoading) ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : !session ? (
        <SignInPrompt title="Inicia sesión" hint="Necesitas una cuenta para ver tus publicaciones." next="/my-pets" />
      ) : (
        <FlatList
          data={mine.data ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 16, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' }}
          renderItem={({ item }) => <PetCard pet={item} />}
          ListEmptyComponent={
            <EmptyState title="Aún no publicaste nada" hint="Publica una mascota perdida, encontrada o en adopción.">
              <View style={{ marginTop: 12 }}><Button label="Crear publicación" onPress={() => router.push('/create-pet' as any)} /></View>
            </EmptyState>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
});
