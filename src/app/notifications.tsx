import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthProvider';
import { listNotifications, markAllRead, notificationHref, subscribeNotifications } from '@/api/notifications';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SignInPrompt } from '@/components/SignInPrompt';
import { theme } from '@/theme';
import type { AppNotification } from '@/types';

const ICONS: Record<AppNotification['type'], React.ComponentProps<typeof Ionicons>['name']> = {
  match: 'sparkles',
  nearby_lost: 'location',
  sighting: 'eye',
  found_report: 'paw',
};

export default function Notifications() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const userId = session?.user.id;
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    listNotifications()
      .then((l) => live && setItems(l))
      .catch(() => live && setFailed(true));
    const off = subscribeNotifications(userId, (n) => setItems((c) => [n, ...(c ?? []).filter((x) => x.id !== n.id)]));
    return () => {
      live = false;
      off();
    };
  }, [userId]);

  if (loading) return <Screen title="Notificaciones" backTo="/"><ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} /></Screen>;
  if (!session) {
    return (
      <Screen title="Notificaciones" backTo="/">
        <SignInPrompt title="Tus notificaciones" hint="Inicia sesión para ver tus alertas." next="/notifications" />
      </Screen>
    );
  }

  const hasUnread = (items ?? []).some((n) => n.read_at === null);
  async function readAll() {
    try {
      await markAllRead();
      const now = new Date().toISOString();
      setItems((c) => (c ?? []).map((n) => (n.read_at ? n : { ...n, read_at: now })));
    } catch {
      setFailed(true);
    }
  }

  return (
    <Screen title="Notificaciones" backTo="/">
      {hasUnread && (
        <Pressable accessibilityRole="button" onPress={readAll} style={s.markAll}>
          <Text style={s.markAllText}>Marcar todas como leídas</Text>
        </Pressable>
      )}
      <FlatList
        data={items ?? []}
        keyExtractor={(n) => n.id}
        contentContainerStyle={s.list}
        ListEmptyComponent={
          items === null && !failed ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={theme.colors.primary} />
          ) : failed ? (
            <EmptyState icon="cloud-offline-outline" title="No pudimos cargar tus notificaciones" hint="Revisa tu conexión e intenta otra vez." />
          ) : (
            <EmptyState icon="notifications-outline" title="Sin notificaciones" hint="Te avisaremos cuando haya novedades." />
          )
        }
        renderItem={({ item }) => {
          const href = notificationHref(item);
          return (
            <Pressable
              disabled={!href}
              onPress={() => href && router.push(href as any)}
              style={[s.row, item.read_at === null && s.unread]}
            >
              <Ionicons name={ICONS[item.type]} size={22} color={theme.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{item.title}</Text>
                {item.body ? <Text style={s.body}>{item.body}</Text> : null}
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { padding: 16, gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
  markAll: { alignSelf: 'flex-end', paddingHorizontal: 16, paddingBottom: 4 },
  markAllText: { color: theme.colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: theme.palette.line },
  unread: { borderColor: theme.colors.primary, backgroundColor: '#FFF7F0' },
  title: { fontSize: 15, fontWeight: '700', color: theme.palette.ink },
  body: { fontSize: 14, color: theme.palette.inkSoft, marginTop: 2 },
});
