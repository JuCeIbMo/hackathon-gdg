import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme';

type Props = { size?: number; withWordmark?: boolean };

/** Logo de Roquito: el chuncho de San Roque con su perro (marca oficial en assets). */
export function Logo({ size = 72, withWordmark = false }: Props) {
  return (
    <View style={s.row}>
      <Image
        source={require('../../../assets/images/logo.png')}
        style={{ width: size, height: size }}
        contentFit="contain"
        accessibilityLabel="Roquito"
      />
      {withWordmark && <Text style={[s.word, { fontSize: size * 0.6 }]}>Roquito</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  word: { fontFamily: theme.fontFamily.display, fontWeight: '800', color: theme.palette.ink, letterSpacing: -1.2 },
});
