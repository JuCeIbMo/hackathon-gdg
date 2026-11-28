import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { PetCard } from '@/types';
import { sharePet } from '@/lib/sharePoster';
import { theme } from '@/theme';

const DONE = { shared: 'Compartido', downloaded: 'Cartel descargado · enlace copiado', copied: 'Enlace copiado', error: 'No se pudo compartir' } as const;

/** Botón "Compartir cartel": genera la imagen "SE BUSCA" + enlace de la publicación. `compact` = solo ícono. */
export function ShareButton({ pet, compact = false }: { pet: PetCard; compact?: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    const r = await sharePet(pet);
    setBusy(false);
    setMsg(DONE[r]);
    setTimeout(() => setMsg(null), 3500);
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Compartir cartel"
      onPress={(e) => { e.stopPropagation?.(); go(); }}
      disabled={busy}
      style={[compact ? s.compact : s.full, busy && { opacity: 0.6 }]}
    >
      <Ionicons name={msg ? 'checkmark' : 'share-social'} size={compact ? 20 : 18} color={compact ? theme.palette.ink : '#fff'} />
      {!compact && <Text style={s.text}>{msg ?? 'Compartir'}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  compact: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' },
  full: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: 10, backgroundColor: theme.colors.primary },
  text: { color: '#fff', fontWeight: '800', fontSize: theme.font.sm },
});
