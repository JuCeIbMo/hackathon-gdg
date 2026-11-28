import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { requestVerification } from '@/api/profile';
import { Button } from '@/components/Button';
import { theme } from '@/theme';

/** Botón "Solicitar verificación" (none/rejected) o aviso de revisión (pending). */
export function VerificationAction() {
  const { profile, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = profile?.verification_status;
  if (status === 'pending') return <Text style={s.info}>Verificación en revisión. Te avisaremos cuando esté lista.</Text>;
  if (status !== 'none' && status !== 'rejected') return null;

  async function request() {
    setBusy(true);
    setError(null);
    try {
      await requestVerification();
      await refreshProfile();
    } catch {
      setError('No pudimos enviar la solicitud. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Button icon="shield-checkmark-outline" label="Solicitar verificación" onPress={request} busy={busy} />
      {error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  info: { textAlign: 'center', fontSize: 14, fontWeight: '600', color: '#A16207' },
  error: { color: theme.colors.lost, textAlign: 'center', fontSize: 14 },
});
