import { useState } from 'react';
import { enableWebPush, pushPermission, type PushResult } from '@/api/push';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthProvider';
import { listMyPets } from '@/api/pets';
import { updateMyProfile } from '@/api/profile';
import { AlertSettings } from '@/components/AlertSettings';
import { getCurrentLatLng } from '@/lib/location';
import { Button } from '@/components/Button';
import { EditProfileForm } from '@/components/EditProfileForm';
import { ModalSheet } from '@/components/ModalSheet';
import { VerificationAction } from '@/components/VerificationAction';
import { Screen } from '@/components/Screen';
import { SignInPrompt } from '@/components/SignInPrompt';
import { theme } from '@/theme';
import type { VerificationStatus } from '@/types';

const VERIFICATION: Record<VerificationStatus, { label: string; color: string; bg: string }> = {
  verified: { label: 'Cuenta verificada', color: theme.colors.found, bg: theme.palette.foundSoft },
  pending: { label: 'Verificación en revisión', color: '#A16207', bg: '#FEF9C3' },
  rejected: { label: 'Verificación rechazada', color: theme.colors.lost, bg: theme.palette.lostSoft },
  none: { label: 'Sin verificar', color: theme.palette.inkSoft, bg: theme.palette.line },
};

export default function ProfileTab() {
  const router = useRouter();
  const { session, profile, loading, signOut, refreshProfile } = useAuth();
  const [onboarding, setOnboarding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [push, setPush] = useState<PushResult | 'idle'>(() => {
    const p = pushPermission();
    return p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : p === 'unsupported' ? 'unsupported' : 'idle';
  });
  const [pushBusy, setPushBusy] = useState(false);
  const mine = useQuery({ queryKey: ['my-pets', session?.user.id], queryFn: listMyPets, enabled: !!session });

  async function logout() {
    setError(null);
    try {
      await signOut();
    } catch {
      setError('No pudimos cerrar tu sesión. Intenta de nuevo.');
    }
  }

  async function activateAlerts() {
    setPushBusy(true);
    setError(null);
    try {
      setPush(await enableWebPush());
    } catch {
      setError('No pudimos activar las alertas. Intenta de nuevo.');
    } finally {
      setPushBusy(false);
    }
  }

  async function activateNeighbourAlerts() {
    setOnboarding(true);
    setError(null);
    try {
      const pos = await getCurrentLatLng();
      if (!pos) {
        setError('No pudimos obtener tu ubicación. Permite el acceso o elígela en "Mi zona" más abajo.');
        return;
      }
      await updateMyProfile({ home_lat: pos.lat, home_lng: pos.lng, alerts_enabled: true });
      await refreshProfile();
      try {
        setPush(await enableWebPush());
      } catch {
        /* las alertas también se ven dentro de la app */
      }
    } catch {
      setError('No pudimos activar las alertas vecinales. Intenta de nuevo.');
    } finally {
      setOnboarding(false);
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
        <VerificationAction />
        {profile && profile.home_lat == null && (
          <View style={s.banner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name="megaphone-outline" size={24} color={theme.colors.primary} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.alertTitle}>Activa las alertas vecinales</Text>
                <Text style={s.alertHint}>Te avisamos si se pierde una mascota cerca de tu casa.</Text>
              </View>
            </View>
            <Button label="Activar alertas vecinales" onPress={activateNeighbourAlerts} busy={onboarding} />
          </View>
        )}
        <View style={s.card}>
          {rows.map(([icon, text], i) => (
            <View key={icon} style={[s.row, i < rows.length - 1 && s.divider]}>
              <Ionicons name={icon} size={20} color={theme.colors.primary} />
              <Text style={s.rowText}>{text}</Text>
            </View>
          ))}
        </View>
        <View style={s.card}>
          <View style={[s.row, { paddingVertical: 14 }]}>
            <Ionicons name="notifications-outline" size={20} color={theme.colors.primary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.alertTitle}>Activar alertas</Text>
              <Text style={s.alertHint}>
                {push === 'granted'
                  ? 'Alertas activadas en este dispositivo.'
                  : push === 'denied'
                    ? 'Recibirás las alertas dentro de la app'
                    : push === 'unsupported'
                      ? 'Este navegador no admite alertas push. Las verás dentro de la app.'
                      : 'Entérate al instante de posibles coincidencias y avistamientos.'}
              </Text>
            </View>
          </View>
          {(push === 'idle') && (
            <View style={{ paddingBottom: 14 }}>
              <Button icon="notifications" label="Activar alertas" onPress={activateAlerts} busy={pushBusy} />
            </View>
          )}
        </View>
        {profile && <AlertSettings key={`${profile.id}-${profile.home_lat}`} profile={profile} onSaved={refreshProfile} />}
        <View style={{ gap: 10 }}>
          <Button icon="add-circle-outline" label="Crear publicación" onPress={() => router.push('/create-pet' as any)} />
          <Button variant="outline" icon="create-outline" label="Editar datos" onPress={() => setEditing(true)} />
          <Button variant="outline" icon="albums-outline" label="Mis publicaciones" onPress={() => router.push('/my-pets' as any)} />
          <Button variant="danger" icon="log-out-outline" label="Cerrar sesión" onPress={logout} />
          {error && <Text style={s.error}>{error}</Text>}
        </View>
      </ScrollView>
      <ModalSheet visible={editing} onClose={() => setEditing(false)}>
        {profile && (
          <EditProfileForm profile={profile} onCancel={() => setEditing(false)} onSaved={async () => { await refreshProfile(); setEditing(false); }} />
        )}
      </ModalSheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 18, paddingBottom: 40, width: '100%', maxWidth: 520, alignSelf: 'center' },
  head: { alignItems: 'center', gap: 8 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', fontSize: 36, fontWeight: '800' },
  name: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 13, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: theme.palette.line, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: theme.palette.line },
  rowText: { fontSize: 15, color: theme.palette.ink, flexShrink: 1 },
  alertTitle: { fontFamily: theme.fontFamily.display, fontSize: 15, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  alertHint: { fontSize: 13, color: theme.palette.inkSoft },
  banner: { gap: 12, padding: 14, borderRadius: 14, backgroundColor: '#FFF1E8', borderWidth: 1, borderColor: '#FFD8BF' },
  error: { color: theme.colors.lost, textAlign: 'center', fontSize: 14 },
});
