import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/EmptyState';

export default function ProfileTab() {
  return (
    <Screen title="Perfil">
      <EmptyState icon="person-outline" title="Tu perfil" />
    </Screen>
  );
}
