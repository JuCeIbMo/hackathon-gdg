import { useRouter } from 'expo-router';
import { EmptyState } from './EmptyState';
import { Button } from './Button';
import { View } from 'react-native';

export function SignInPrompt({ title, hint, next }: { title: string; hint: string; next: string }) {
  const router = useRouter();
  return (
    <EmptyState icon="lock-closed-outline" title={title} hint={hint}>
      <View style={{ marginTop: 12, alignSelf: 'stretch', maxWidth: 280 }}>
        <Button label="Iniciar sesión" onPress={() => router.push(`/login?next=${encodeURIComponent(next)}` as any)} />
      </View>
    </EmptyState>
  );
}
