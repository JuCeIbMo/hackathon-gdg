import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { MAX_PHOTOS } from '@/lib/constants';
import { theme } from '@/theme';
import { useState } from 'react';

type Props = { photos: string[]; onChange: (photos: string[]) => void };

export function PhotoPicker({ photos, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const remaining = MAX_PHOTOS - photos.length;

  async function fromGallery() {
    setError(null);
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
    });
    if (!r.canceled) onChange([...photos, ...r.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  }

  async function fromCamera() {
    setError(null);
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError('Necesitamos permiso para usar la cámara.');
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (!r.canceled) onChange([...photos, r.assets[0].uri].slice(0, MAX_PHOTOS));
    } catch {
      setError('No pudimos abrir la cámara. Prueba con la galería.');
    }
  }

  return (
    <View style={s.wrap}>
      <View style={s.grid}>
        {photos.map((uri, i) => (
          <View key={uri} style={s.thumbWrap}>
            <Image source={{ uri }} style={s.thumb} contentFit="cover" />
            {i === 0 && <View style={s.cover}><Text style={s.coverText}>Portada</Text></View>}
            <Pressable
              accessibilityLabel="Quitar foto"
              style={s.remove}
              onPress={() => onChange(photos.filter((p) => p !== uri))}
            >
              <Ionicons name="close" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
      </View>
      {remaining > 0 && (
        <View style={s.buttons}>
          <Pressable style={s.btn} onPress={fromGallery} accessibilityRole="button">
            <Ionicons name="images-outline" size={20} color={theme.colors.primary} />
            <Text style={s.btnText}>Galería</Text>
          </Pressable>
          <Pressable style={s.btn} onPress={fromCamera} accessibilityRole="button">
            <Ionicons name="camera-outline" size={20} color={theme.colors.primary} />
            <Text style={s.btnText}>Cámara</Text>
          </Pressable>
        </View>
      )}
      <Text style={s.hint}>{photos.length} de {MAX_PHOTOS} fotos · la primera es la portada</Text>
      {error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { width: 96, height: 96, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  cover: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(242,107,29,0.92)', paddingVertical: 2 },
  coverText: { color: '#fff', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  remove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(17,24,39,0.75)', alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.primary, backgroundColor: '#FFF7F2' },
  btnText: { color: theme.colors.primary, fontWeight: '700', fontSize: 15 },
  hint: { fontSize: 12, color: theme.palette.muted },
  error: { fontSize: 13, color: theme.colors.lost },
});
