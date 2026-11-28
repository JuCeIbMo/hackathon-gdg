import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { reportSighting } from '@/api/sightings';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { PetMap } from '@/components/PetMap';
import { getCurrentLatLng } from '@/lib/location';
import { photoToAiImage } from '@/lib/photos';
import { TARIJA_CENTER } from '@/lib/constants';
import { theme } from '@/theme';
import type { LatLng } from '@/types';

export const SIGHTING_THANKS = '¡Gracias! Avisamos a su familia.';
const NOTE_MAX = 280;
const WHEN = [
  { label: 'Ahora', mins: 0 },
  { label: 'Hace 1 h', mins: 60 },
  { label: 'Hace 3 h', mins: 180 },
  { label: 'Ayer', mins: 1440 },
] as const;

type Props = { petId: string; petName: string; petLocation?: LatLng | null; onDone: (message: string) => void; onCancel: () => void };

export function SightingForm({ petId, petName, petLocation, onDone, onCancel }: Props) {
  const { session } = useAuth();
  const [photo, setPhoto] = useState<string | null>(null);
  const [loc, setLoc] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [mins, setMins] = useState(0);
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(camera: boolean) {
    setError(null);
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return setError('Necesitamos permiso para usar la cámara.');
      }
      const r = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (!r.canceled) setPhoto(r.assets[0].uri);
    } catch {
      setError('No pudimos abrir la foto. Puedes enviar el aviso sin ella.');
    }
  }

  async function useGps() {
    setLocating(true);
    setError(null);
    const here = await getCurrentLatLng();
    setLocating(false);
    if (here) setLoc(here);
    else setError('No pudimos obtener tu ubicación. Toca el mapa para marcarla.');
  }

  async function submit() {
    if (!loc) return setError('Indica dónde la viste: usa tu ubicación o toca el mapa.');
    setBusy(true);
    setError(null);
    try {
      let image;
      if (photo) {
        try { image = await photoToAiImage(photo); } catch { /* sigue sin foto */ }
      }
      await reportSighting({
        pet_id: petId,
        lat: loc.lat,
        lng: loc.lng,
        seen_at: new Date(Date.now() - mins * 60_000).toISOString(),
        note: note.trim() || undefined,
        reporter_name: !session && name.trim() ? name.trim() : undefined,
        reporter_phone: !session && phone.trim() ? phone.trim() : undefined,
        image,
      });
      onDone(SIGHTING_THANKS);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos enviar tu aviso.');
    } finally {
      setBusy(false);
    }
  }

  const center = loc ?? petLocation ?? TARIJA_CENTER;
  return (
    <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Lo vi aquí</Text>
      <Text style={s.sub}>Cuéntanos dónde viste a {petName}. Tarda unos segundos.</Text>

      <Text style={s.label}>Foto (opcional)</Text>
      {photo ? (
        <View style={s.thumbWrap}>
          <Image source={{ uri: photo }} style={s.thumb} contentFit="cover" />
          <Pressable accessibilityLabel="Quitar foto" style={s.remove} onPress={() => setPhoto(null)}>
            <Ionicons name="close" size={14} color="#fff" />
          </Pressable>
        </View>
      ) : (
        <View style={s.row}>
          <Pressable accessibilityRole="button" style={s.pick} onPress={() => pick(true)}>
            <Ionicons name="camera-outline" size={18} color={theme.colors.primary} /><Text style={s.pickText}>Cámara</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={s.pick} onPress={() => pick(false)}>
            <Ionicons name="images-outline" size={18} color={theme.colors.primary} /><Text style={s.pickText}>Galería</Text>
          </Pressable>
        </View>
      )}

      <Text style={s.label}>¿Dónde la viste?</Text>
      <Button variant="outline" icon="locate" label={loc ? 'Ubicación marcada (actualizar)' : 'Usar mi ubicación'} busy={locating} onPress={useGps} />
      <View style={s.map}>
          <PetMap
            pins={loc ? [{ id: 'here', kind: 'sighting', lat: loc.lat, lng: loc.lng, petId, title: 'Aquí', photo: null }] : []}
            center={loc ?? petLocation ?? undefined}
            zoom={15}
            onPinPress={() => {}}
            onMapPress={setLoc}
          />
        </View>
      <Text style={s.hint}>{loc ? `Marcado: ${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}` : 'O toca el mapa para marcar el lugar.'}</Text>

      <Text style={s.label}>¿Cuándo?</Text>
      <View style={s.chips}>
        {WHEN.map((w) => (
          <Pressable key={w.label} accessibilityRole="button" onPress={() => setMins(w.mins)} style={[s.chip, mins === w.mins && s.chipOn]}>
            <Text style={[s.chipText, mins === w.mins && s.chipTextOn]}>{w.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>Nota (opcional)</Text>
      <TextInput
        style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
        multiline maxLength={NOTE_MAX} value={note} onChangeText={setNote}
        placeholder="Ej.: iba hacia la plaza, se veía asustada"
      />
      <Text style={s.hint}>{note.length}/{NOTE_MAX}</Text>

      {!session && (
        <>
          <Text style={s.label}>Tu contacto (opcional)</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Tu nombre" maxLength={80} />
          <TextInput style={s.input} value={phone} onChangeText={setPhone} placeholder="Tu teléfono" keyboardType="phone-pad" maxLength={30} />
        </>
      )}

      {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}
      <Button label="Enviar aviso" icon="paper-plane" busy={busy} onPress={submit} />
      <Button variant="ghost" label="Cancelar" onPress={onCancel} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  sub: { fontSize: 14, color: theme.palette.inkSoft },
  label: { fontFamily: theme.fontFamily.display, fontSize: 14, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, marginTop: 4 },
  row: { flexDirection: 'row', gap: 10 },
  pick: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.primary, backgroundColor: '#FFF7F2' },
  pickText: { color: theme.colors.primary, fontWeight: '700' },
  thumbWrap: { width: 96, height: 96, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  remove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(17,24,39,0.75)', alignItems: 'center', justifyContent: 'center' },
  map: { height: 200, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.palette.line },
  hint: { fontSize: 12, color: theme.palette.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.palette.line, backgroundColor: '#fff' },
  chipOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontWeight: '600', color: theme.palette.ink },
  chipTextOn: { color: '#fff' },
  input: { borderWidth: 1, borderColor: theme.palette.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#fff' },
  error: { color: theme.colors.lost, fontSize: 13, fontWeight: '600' },
});
