import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthProvider';
import { listMyPets } from '@/api/pets';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SignInPrompt } from '@/components/SignInPrompt';
import { theme } from '@/theme';
import type { VerificationStatus } from '@/types';

const VERIFICATION: Record<VerificationStatus, { label: string; color: string; bg: string }> = {
  verified: { label: 'Cuenta verificada', color: theme.colors.found, bg: '#DCFCE7' },
  pending: { label: 'Verificación en revisión', color: '#A16207', bg: '#FEF9C3' },
  rejected: { label: 'Verificación rechazada', color: theme.colors.lost, bg: '#FEE2E2' },
  none: { label: 'Sin verificar', color: '#6B7280', bg: '#F3F4F6' },
};

export default function ProfileTab() {
  const router = useRouter();
  const { session, profile, loading, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const mine = useQuery({ queryKey: ['my-pets', session?.user.id], queryFn: listMyPets, enabled: !!session });

  async function logout() {
    setError(null);
    try {
      await signOut();
    } catch {
      setError('No pudimos cerrar tu sesión. Intenta de nuevo.');
    }
  }

  if (loading) return <Screen title="Perfil"><ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} /></Screen>;
  if (!session) {
    return (
      <Screen title="Perfil">
        <SignInPrompt title="Tu perfil en Roquito" hint="Inicia sesión para publicar mascotas y gestionar tus publicaciones." next="/profile" />
      </Screen>
    );
  }

  const name = profile?.name ?? 'Sin nombre';
  const v = VERIFICATION[profile?.verification_status ?? 'none'];
  const rows: [React.ComponentProps<typeof Ionicons>['name'], string][] = [
    ['mail-outline', profile?.email ?? session.user.email ?? '—'],
    ['call-outline', profile?.phone ?? 'Sin teléfono'],
    ['location-outline', profile?.city ?? 'Tarija'],
    ['paw-outline', `${mine.data?.length ?? 0} ${mine.data?.length === 1 ? 'publicación' : 'publicaciones'}`],
  ];

  return (
    <Screen title="Perfil">
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.head}>
          <View style={s.avatar}><Text style={s.initial}>{name.trim().charAt(0).toUpperCase()}</Text></View>
          <Text style={s.name}>{name}</Text>
          <View style={[s.pill, { backgroundColor: v.bg }]}>
            <Ionicons name={profile?.verification_status === 'verified' ? 'checkmark-circle' : 'time-outline'} size={14} color={v.color} />
            <Text style={[s.pillText, { color: v.color }]}>{v.label}</Text>
          </View>
        </View>
        <View style={s.card}>
          {rows.map(([icon, text], i) => (
            <View key={icon} style={[s.row, i < rows.length - 1 && s.divider]}>
              <Ionicons name={icon} size={20} color={theme.colors.primary} />
              <Text style={s.rowText}>{text}</Text>
            </View>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <Button icon="add-circle-outline" label="Crear publicación" onPress={() => router.push('/create-pet' as any)} />
          <Button variant="outline" icon="albums-outline" label="Mis publicaciones" onPress={() => router.push('/my-pets' as any)} />
          <Button variant="danger" icon="log-out-outline" label="Cerrar sesión" onPress={logout} />
          {error && <Text style={s.error}>{error}</Text>}
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 18, paddingBottom: 40, width: '100%', maxWidth: 520, alignSelf: 'center' },
  head: { alignItems: 'center', gap: 8 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', fontSize: 36, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', color: '#111827' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 13, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#F0F0F0', paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  rowText: { fontSize: 15, color: '#111827', flexShrink: 1 },
  error: { color: theme.colors.lost, textAlign: 'center', fontSize: 14 },
});
