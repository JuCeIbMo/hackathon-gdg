import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/EmptyState';

export default function MapTab() {
  return (
    <Screen title="Mapa">
      <EmptyState icon="map-outline" title="Mapa en preparación" hint="Pronto verás aquí las mascotas cerca de ti." />
    </Screen>
  );
}
