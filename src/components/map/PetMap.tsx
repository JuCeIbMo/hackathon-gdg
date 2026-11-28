import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';
import type { PetMapProps } from './types';

/** Versión nativa: por ahora el mapa interactivo es solo web (PWA). Ver PetMap.web.tsx. */
export default function PetMap(_props: PetMapProps) {
  return (
    <View style={s.box}>
      <Ionicons name="map-outline" size={32} color={theme.palette.muted} />
      <Text style={s.text}>El mapa está disponible en la versión web.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#EADFCF' },
  text: { color: theme.palette.inkSoft, fontSize: theme.font.md },
});
