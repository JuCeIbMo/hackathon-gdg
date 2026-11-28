import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HangingRibbon } from '@/components/ui/Ribbon';
import { theme } from '@/theme';

type Props = {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  hint?: string;
  /** Normalmente un <Button/> de acción. */
  children?: React.ReactNode;
};

/** Pantalla/lista vacía: una cinta fucsia colgando, ícono, título y acción opcional. */
export function EmptyState({ icon = 'paw-outline', title, hint, children }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.mark}>
        <HangingRibbon color={theme.colors.primary} width={14} length={30} />
        <Ionicons name={icon} size={34} color={theme.palette.ink} />
      </View>
      <Text style={s.title}>{title}</Text>
      {hint && <Text style={s.hint}>{hint}</Text>}
      {children && <View style={s.action}>{children}</View>}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 40, paddingBottom: 56, paddingHorizontal: 32, gap: 10 },
  mark: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
  title: { fontFamily: theme.fontFamily.display, fontSize: theme.font.xl, lineHeight: 28, fontWeight: '800', color: theme.palette.ink, textAlign: 'center', letterSpacing: -0.5 },
  hint: { fontSize: theme.font.md, lineHeight: 22, color: theme.palette.inkSoft, textAlign: 'center', maxWidth: 300 },
  action: { marginTop: 12, alignSelf: 'stretch' },
});
