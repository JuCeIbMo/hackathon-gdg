import { StyleSheet, Text, View } from 'react-native';
import { RibbonTail } from '@/components/ui/Ribbon';
import { theme } from '@/theme';

type Props = { size?: number; withWordmark?: boolean };

/**
 * Marca de Roquito: una escarapela (como las de la fiesta de San Roque) con la R,
 * y dos cintas que cuelgan: fucsia (Roquito) y roja (se busca).
 */
export function Logo({ size = 72, withWordmark = false }: Props) {
  const rw = size * 0.2; // ancho de cada cinta
  const rl = size * 0.36; // largo de cada cinta
  return (
    <View style={s.row} accessibilityRole="image" accessibilityLabel="Roquito">
      <View style={{ width: size, height: size + rl * 0.7 }}>
        <View style={[s.tails, { top: size * 0.62, left: size * 0.26 }]}>
          <View style={{ transform: [{ rotate: '14deg' }] }}>
            <View style={{ width: rw, height: rl, backgroundColor: theme.colors.lost }} />
            <RibbonTail color={theme.colors.lost} width={rw} depth={rw * 0.8} />
          </View>
          <View style={{ transform: [{ rotate: '-12deg' }], marginLeft: size * 0.06 }}>
            <View style={{ width: rw, height: rl, backgroundColor: theme.colors.primary }} />
            <RibbonTail color={theme.colors.primary} width={rw} depth={rw * 0.8} />
          </View>
        </View>
        <View
          style={[
            s.rosette,
            { width: size, height: size, borderRadius: size / 2, borderWidth: size * 0.09 },
          ]}
        >
          <Text style={[s.r, { fontSize: size * 0.58, lineHeight: size * 0.66 }]}>R</Text>
        </View>
      </View>
      {withWordmark && <Text style={[s.word, { fontSize: size * 0.6 }]}>Roquito</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tails: { position: 'absolute', flexDirection: 'row' },
  rosette: {
    position: 'absolute', top: 0, left: 0, backgroundColor: theme.palette.ink, borderColor: theme.colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  r: { fontFamily: theme.fontFamily.display, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  word: { fontFamily: theme.fontFamily.display, fontWeight: '800', color: theme.palette.ink, letterSpacing: -1.2, marginTop: 4 },
});
