import { useEffect, useState } from 'react';
import { Animated, type DimensionValue, Platform, StyleSheet, View } from 'react-native';
import { theme } from '@/theme';

type Props = { width?: DimensionValue; height?: number; radius?: number };

/** Bloque que «respira» mientras carga contenido. */
export function Skeleton({ width = '100%', height = 16, radius = 2 }: Props) {
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: '#ECE9E5', opacity }} />;
}

/** Esqueleto con la forma de una fila de mascota. */
export function PetCardSkeleton() {
  return (
    <View style={s.row}>
      <Skeleton width={84} height={84} radius={0} />
      <View style={s.body}>
        <Skeleton width="40%" height={12} />
        <Skeleton width="65%" height={24} />
        <Skeleton width="80%" height={14} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: theme.palette.line },
  body: { flex: 1, gap: 8, justifyContent: 'center' },
});
