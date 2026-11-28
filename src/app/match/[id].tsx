import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireAuth, useAuth } from '@/auth/AuthProvider';
import { confirmMatch, dismissMatch, getMatch, matchContactPhone } from '@/api/matches';
import { resolvePet } from '@/api/pets';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ModalSheet } from '@/components/ModalSheet';
import { ResolveDialog } from '@/components/ResolveDialog';
import { Toast } from '@/components/Toast';
import { petContactMessage, whatsappUrl } from '@/lib/contact';
import { reserveTab } from '@/lib/openExternal';
import { MATCH_THRESHOLD } from '@/lib/constants';
import { theme } from '@/theme';
import type { MatchStatus, ResolutionType } from '@/types';

const STATUS_TEXT: Record<MatchStatus, string> = {
  pending: 'Pendiente de confirmar por el dueño',
  confirmed: 'Confirmada: ¡es la mascota!',
  dismissed: 'Descartada por el dueño',
};

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { session, loading: authLoading } = useAuth();
  const [busy, setBusy] = useState<'confirm' | 'dismiss' | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading) requireAuth(router, session, `/match/${id}`);
  }, [authLoading, session, router, id]);

  const q = useQuery({ queryKey: ['match', id], queryFn: () => getMatch(id), enabled: !!session });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const m = q.data;
  const uid = session?.user.id;
  const isOwner = !!m && !!uid && m.lost.owner_id === uid;
  const phone = m && uid ? matchContactPhone(m, uid) : null;
  const otherPhoto = m ? (m.found?.photos[0] ?? m.finder_photo_url) : null;
  const high = !!m && m.score >= MATCH_THRESHOLD;

  async function itsMine() {
    if (!m) return;
    const open = reserveTab();
    setBusy('confirm');
    try {
      await confirmMatch(m.id);
      qc.invalidateQueries({ queryKey: ['match', id] });
      open(phone ? whatsappUrl(phone, petContactMessage(m.lost.name)) : null);
      setResolveOpen(true);
    } catch {
      open(null);
      setToast('No pudimos confirmar. Intenta de nuevo.');
    } finally {
      setBusy(null);
    }
  }

  async function notMine() {
    if (!m) return;
    setBusy('dismiss');
    try {
      await dismissMatch(m.id);
      qc.invalidateQueries({ queryKey: ['match', id] });
      back();
    } catch {
      setToast('No pudimos descartar. Intenta de nuevo.');
    } finally {
      setBusy(null);
    }
  }

  async function resolve(r: ResolutionType) {
    if (!m) return;
    try {
      await resolvePet(m.lost.id, r);
      setResolveOpen(false);
      qc.invalidateQueries({ queryKey: ['pets'] });
      qc.invalidateQueries({ queryKey: ['my-pets'] });
      router.replace(`/pet/${m.lost.id}` as any);
    } catch {
      setToast('No pudimos marcarla como resuelta.');
    }
  }

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Volver" onPress={back} style={s.back}>
          <Ionicons name="arrow-back" size={22} color={theme.palette.ink} />
        </Pressable>
        <Text style={s.title}>Posible coincidencia</Text>
      </View>
      {authLoading || q.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
      ) : !m ? (
        <EmptyState icon="alert-circle-outline" title="No encontramos esta coincidencia" hint="Puede que ya no exista o que no tengas acceso.">
          <View style={{ marginTop: 12 }}><Button variant="outline" label="Volver" onPress={back} /></View>
        </EmptyState>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          <View style={s.photos}>
            <View style={s.col}>
              <Image source={{ uri: m.lost.cover_url ?? undefined }} style={s.photo} contentFit="cover" />
              <Text style={s.label}>Perdida</Text>
              <Text style={s.name} numberOfLines={1}>{m.lost.name}</Text>
            </View>
            <Ionicons name="swap-horizontal" size={24} color={theme.palette.muted} />
            <View style={s.col}>
              <Image source={{ uri: otherPhoto ?? undefined }} style={s.photo} contentFit="cover" />
              <Text style={s.label}>Encontrada</Text>
              <Text style={s.name} numberOfLines={1}>{m.found?.name ?? 'Reporte de un vecino'}</Text>
            </View>
          </View>

          <View style={s.scoreBox}>
            <Text style={[s.score, { color: high ? theme.colors.found : '#A16207' }]}>{m.score}%</Text>
            <Text style={s.scoreLabel}>{high ? 'Coincidencia alta' : 'Coincidencia posible'}</Text>
          </View>
          {m.reasons.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>Por qué creemos que coincide</Text>
              {m.reasons.map((r, i) => <Text key={i} style={s.reason}>{'•  '}{r}</Text>)}
            </View>
          )}

          <View style={s.statusPill}>
            <Ionicons name={m.status === 'confirmed' ? 'checkmark-circle' : m.status === 'dismissed' ? 'close-circle' : 'time-outline'} size={16} color={theme.palette.ink} />
            <Text style={s.statusText}>{STATUS_TEXT[m.status]}</Text>
          </View>

          <View style={{ gap: 10 }}>
            {isOwner && m.status === 'pending' && (
              <>
                <Button icon="heart" label="¡Es mi mascota!" onPress={itsMine} busy={busy === 'confirm'} />
                <Button variant="outline" icon="close" label="No es" onPress={notMine} busy={busy === 'dismiss'} />
              </>
            )}
            {isOwner && m.status === 'confirmed' && m.lost.status !== 'resolved' && (
              <Button icon="checkmark-done" label="Marcar como resuelta" onPress={() => setResolveOpen(true)} />
            )}
            {phone ? (
              <Button
                variant="whatsapp" icon="logo-whatsapp"
                label={isOwner ? 'Escribir a quien la encontró' : 'Escribir al dueño'}
                onPress={() => { const open = reserveTab(); open(whatsappUrl(phone, petContactMessage(m.lost.name))); }}
              />
            ) : (
              <Text style={s.noPhone}>{isOwner ? 'Quien la encontró no dejó un teléfono.' : 'El dueño no dejó un teléfono.'}</Text>
            )}
            <Button variant="ghost" label="Ver publicación" icon="paw-outline" onPress={() => router.push(`/pet/${m.lost.id}` as any)} />
          </View>
        </ScrollView>
      )}
      <ModalSheet visible={resolveOpen} onClose={() => setResolveOpen(false)}>
        <ResolveDialog onResolve={resolve} />
      </ModalSheet>
      <Toast message={toast} tone="error" onHide={() => setToast(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.palette.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: theme.palette.line, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: theme.fontFamily.display, fontSize: 22, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  content: { padding: 16, gap: 16, paddingBottom: 48, width: '100%', maxWidth: 520, alignSelf: 'center' },
  photos: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  col: { flex: 1, gap: 2 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 14, backgroundColor: theme.palette.line },
  label: { fontSize: 12, color: theme.palette.inkSoft, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  name: { fontFamily: theme.fontFamily.display, fontSize: 15, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, textAlign: 'center' },
  scoreBox: { alignItems: 'center' },
  score: { fontSize: 64, fontWeight: '900', letterSpacing: -2 },
  scoreLabel: { fontFamily: theme.fontFamily.display, fontSize: 15, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  card: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: theme.palette.line, padding: 14, gap: 6 },
  cardTitle: { fontFamily: theme.fontFamily.display, fontSize: 15, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4, marginBottom: 2 },
  reason: { fontSize: 14, color: theme.palette.ink, lineHeight: 20 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: theme.palette.line, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontFamily: theme.fontFamily.display, fontSize: 13, fontWeight: '700', color: theme.palette.ink, letterSpacing: -0.4 },
  noPhone: { fontSize: 14, color: theme.palette.inkSoft, textAlign: 'center' },
});
