import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/theme';

type Props = {
  title: string;
  children: React.ReactNode;
  /** Muestra la flecha de volver; si no hay historial va a esta ruta. */
  backTo?: string;
};

/** Contenedor con título para pantallas simples (favoritos, perfil, notificaciones). */
export function Screen({ title, children, backTo }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace(backTo as any));
  return (
    <View style={[s.root, { paddingTop: insets.top + 12 }]}>
      <View style={s.header}>
        {backTo ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={back} style={s.back}>
            <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
          </Pressable>
        ) : null}
        <Text style={[s.title, backTo ? s.titleSmall : null]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 26, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  titleSmall: { fontSize: 22 },
});
