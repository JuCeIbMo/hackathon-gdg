import { ActivityIndicator, FlatList } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { listFavorites } from '@/api/favorites';
import { PetCard } from '@/components/PetCard';
import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/EmptyState';
import { SignInPrompt } from '@/components/SignInPrompt';
import { theme } from '@/theme';

export default function FavoritesTab() {
  const { session, loading } = useAuth();
  const favs = useQuery({
    queryKey: ['favorites', session?.user.id],
    queryFn: listFavorites,
    enabled: !!session,
  });
  return (
    <Screen title="Favoritos">
      {loading || (session && favs.isLoading) ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : !session ? (
        <SignInPrompt title="Guarda tus favoritas" hint="Inicia sesión para ver las mascotas que guardaste." next="/favorites" />
      ) : (
        <FlatList
          data={favs.data ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14 }}
          renderItem={({ item }) => <PetCard pet={item} />}
          ListEmptyComponent={<EmptyState icon="heart-outline" title="No tienes favoritos" hint="Toca “Guardar en favoritos” en una publicación para verla aquí." />}
          refreshing={favs.isRefetching}
          onRefresh={() => favs.refetch()}
        />
      )}
    </Screen>
  );
}
