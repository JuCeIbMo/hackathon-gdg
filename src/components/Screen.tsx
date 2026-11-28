import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Contenedor con título para pantallas simples (mapa, favoritos, perfil). */
export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.root, { paddingTop: insets.top + 12 }]}>
      <Text style={s.title}>{title}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAFAF9' },
  title: { fontSize: 26, fontWeight: '800', color: '#111827', paddingHorizontal: 16, paddingBottom: 12 },
});
