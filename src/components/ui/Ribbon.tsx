import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { onRibbon, theme } from '@/theme';

/**
 * Remate «cola de golondrina» de una cinta: un rectángulo del color con una muesca en V.
 * `dir` indica hacia dónde apunta la cinta (abajo: colgando; derecha: banderín).
 */
export function RibbonTail({ color, width, depth, dir = 'down' }: { color: string; width: number; depth: number; dir?: 'down' | 'right' }) {
  if (dir === 'right') {
    return (
      <View
        style={{
          width: 0, height: 0, borderTopWidth: width / 2, borderBottomWidth: width / 2, borderRightWidth: depth,
          borderTopColor: color, borderBottomColor: color, borderRightColor: 'transparent',
        }}
      />
    );
  }
  return (
    <View
      style={{
        width: 0, height: 0, borderLeftWidth: width / 2, borderRightWidth: width / 2, borderBottomWidth: depth,
        borderLeftColor: color, borderRightColor: color, borderBottomColor: 'transparent',
      }}
    />
  );
}

/** Cinta vertical que cuelga (se usa al borde de filas y fichas). */
export function HangingRibbon({ color, width = 12, length = 44, style }: { color: string; width?: number; length?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style} pointerEvents="none">
      <View style={{ width, height: length, backgroundColor: color }} />
      <RibbonTail color={color} width={width} depth={width * 0.8} />
    </View>
  );
}

/** Banderín horizontal con texto: «SE BUSCA», «¡VOLVIÓ A CASA!». */
export function RibbonBanner({ label, color, size = 'md' }: { label: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const h = size === 'lg' ? 46 : size === 'md' ? 32 : 24;
  const fs = size === 'lg' ? 22 : size === 'md' ? 15 : 12;
  return (
    <View style={s.banner} accessibilityRole="text">
      <View style={[s.bannerBody, { height: h, backgroundColor: color, paddingHorizontal: size === 'sm' ? 8 : 12 }]}>
        <Text style={[s.bannerText, { fontSize: fs, color: onRibbon(color) }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <RibbonTail color={color} width={h} depth={h * 0.4} dir="right" />
    </View>
  );
}

/** Faja de aguayo: franjas tejidas. Único ornamento del mundo. */
export function Faja({ height = 8, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', height }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[...theme.faja, ...theme.faja].map(([c, w], i) => (
        <View key={i} style={{ flex: w, backgroundColor: c }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  banner: { flexDirection: 'row', alignSelf: 'flex-start' },
  bannerBody: { justifyContent: 'center' },
  bannerText: { fontFamily: theme.fontFamily.display, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
});
