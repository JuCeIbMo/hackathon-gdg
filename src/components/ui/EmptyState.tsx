import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme';

type Props = {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  hint?: string;
  /** Normalmente un <Button/> de acción. */
  children?: React.ReactNode;
};

/** Pantalla/lista vacía: ícono, título en serif, pista y acción opcional. */
export function EmptyState({ icon = 'paw', title, hint, children }: Props) {
  return (
    <View style={s.wrap}>
      <Ionicons name={icon} size={40} color={theme.colors.primary} />
      <Text style={s.title}>{title}</Text>
      {hint && <Text style={s.hint}>{hint}</Text>}
      {children && <View style={s.action}>{children}</View>}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 32, gap: 10 },
  title: { fontFamily: theme.fontFamily.display, fontSize: theme.font.xl, fontWeight: '700', color: theme.palette.ink, textAlign: 'center' },
  hint: { fontSize: theme.font.md, lineHeight: 22, color: theme.palette.inkSoft, textAlign: 'center', maxWidth: 300 },
  action: { marginTop: 12, alignSelf: 'stretch' },
});
