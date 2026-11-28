import { useEffect, useState } from 'react';
import { Animated, type DimensionValue, StyleSheet, View } from 'react-native';
import { theme } from '@/theme';

type Props = { width?: DimensionValue; height?: number; radius?: number };

/** Bloque gris que "respira" mientras carga contenido. */
export function Skeleton({ width = '100%', height = 16, radius = theme.radius.sm }: Props) {
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: '#EADFD5', opacity }} />;
}

/** Esqueleto con la forma de un PetCard, para listas en carga. */
export function PetCardSkeleton() {
  return (
    <View style={s.card}>
      <Skeleton height={200} radius={0} />
      <View style={s.body}>
        <Skeleton width="55%" height={20} />
        <Skeleton width="80%" />
        <Skeleton width="40%" height={12} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: theme.radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: theme.palette.line },
  body: { padding: 16, gap: 10 },
});
