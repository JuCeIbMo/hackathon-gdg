import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/EmptyState';

export default function FavoritesTab() {
  return (
    <Screen title="Favoritos">
      <EmptyState icon="heart-outline" title="No tienes favoritos" />
    </Screen>
  );
}
