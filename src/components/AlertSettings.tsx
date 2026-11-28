import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { updateMyProfile } from '@/api/profile';
import { Button } from './Button';
import { HomePicker } from './HomePicker';
import { ALERT_RADII } from '@/lib/constants';
import { getCurrentLatLng } from '@/lib/location';
import { theme } from '@/theme';
import type { LatLng, Profile } from '@/types';

type Props = { profile: Profile; onSaved?: () => void };

/** Ajustes de la alerta vecinal: interruptor, radio y ubicación de casa. */
export function AlertSettings({ profile, onSaved }: Props) {
  const [enabled, setEnabled] = useState(profile.alerts_enabled);
  const [radius, setRadius] = useState(profile.alert_radius_km);
  const [home, setHome] = useState<LatLng | null>(
    profile.home_lat != null && profile.home_lng != null ? { lat: profile.home_lat, lng: profile.home_lng } : null,
  );
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(patch: Parameters<typeof updateMyProfile>[0]): Promise<boolean> {
    setMsg(null);
    try {
      await updateMyProfile(patch);
      onSaved?.();
      return true;
    } catch {
      setMsg('No pudimos guardar los cambios. Intenta de nuevo.');
      return false;
    }
  }

  async function toggle(v: boolean) {
    const prev = enabled;
    setEnabled(v);
    if (!(await save({ alerts_enabled: v }))) setEnabled(prev);
  }

  async function chooseRadius(km: number) {
    const prev = radius;
    setRadius(km);
    if (!(await save({ alert_radius_km: km }))) setRadius(prev);
  }

  async function saveHome(p: LatLng) {
    if (await save({ home_lat: p.lat, home_lng: p.lng })) {
      setHome(p);
      setPicking(false);
    }
  }

  async function useCurrent() {
    setBusy(true);
    setMsg(null);
    const p = await getCurrentLatLng();
    if (p) await saveHome(p);
    else setMsg('No pudimos obtener tu ubicación. Revisa el permiso o elige en el mapa.');
    setBusy(false);
  }

  return (
    <View style={s.card}>
      <View style={s.row}>
        <Ionicons name="alert-circle-outline" size={22} color={theme.colors.primary} />
        <Text style={s.title}>Alertas de mascotas perdidas cerca de mí</Text>
        <Switch
          value={enabled}
          onValueChange={toggle}
          accessibilityLabel="Alertas de mascotas perdidas cerca de mí"
          trackColor={{ true: theme.colors.primary, false: theme.palette.line }}
        />
      </View>
      {enabled && (
        <>
          <Text style={s.label}>Radio de aviso</Text>
          <View style={s.radii}>
            {ALERT_RADII.map((km) => (
              <Pressable
                key={km}
                accessibilityRole="button"
                accessibilityState={{ selected: radius === km }}
                onPress={() => chooseRadius(km)}
                style={[s.radius, radius === km && s.radiusOn]}
              >
                <Text style={[s.radiusText, radius === km && s.radiusTextOn]}>{km} km</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.label}>Mi zona</Text>
          <Text style={s.hint}>
            {home ? `Ubicación guardada (${home.lat.toFixed(4)}, ${home.lng.toFixed(4)})` : 'Aún no definiste tu ubicación: sin ella no podemos avisarte.'}
          </Text>
          <View style={{ gap: 8 }}>
            <Button variant="outline" icon="locate" label="Usar mi ubicación actual" onPress={useCurrent} busy={busy} />
            {Platform.OS === 'web' && (
              <Button variant="outline" icon="map-outline" label="Elegir en el mapa" onPress={() => setPicking((v) => !v)} />
            )}
          </View>
          {picking && <HomePicker initial={home} onPick={saveHome} />}
        </>
      )}
      {msg && <Text style={s.error}>{msg}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: theme.palette.line, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: theme.palette.ink },
  label: { fontSize: 13, fontWeight: '700', color: theme.palette.ink, marginTop: 4 },
  hint: { fontSize: 13, color: theme.palette.inkSoft },
  radii: { flexDirection: 'row', gap: 8 },
  radius: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.palette.line, backgroundColor: '#fff' },
  radiusOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  radiusText: { fontSize: 15, fontWeight: '700', color: theme.palette.ink },
  radiusTextOn: { color: '#fff' },
  error: { color: theme.colors.lost, fontSize: 13 },
});
