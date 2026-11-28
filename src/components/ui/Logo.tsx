import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';

type Props = { size?: number; withWordmark?: boolean };

/** Logo de Roquito (patita sobre naranja). `withWordmark` agrega el nombre al costado. */
export function Logo({ size = 72, withWordmark = false }: Props) {
  return (
    <View style={s.row}>
      <Image
        source={require('../../../assets/brand/logo.png')}
        style={{ width: size, height: size, borderRadius: size * 0.22 }}
        accessibilityLabel="Logo de Roquito"
      />
      {withWordmark && <Text style={[s.word, { fontSize: size * 0.56 }]}>Roquito</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  word: { fontFamily: theme.fontFamily.display, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.5 },
});
