import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthProvider';
import { listNotifications, subscribeNotifications } from '@/api/notifications';
import { theme } from '@/theme';
import type { AppNotification } from '@/types';

/** Campana con badge de no leídas; se actualiza en tiempo real. Solo se muestra con sesión. */
export function NotificationBell() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    let live = true;
    listNotifications()
      .then((list) => live && setItems((cur) => mergeById(list, cur)))
      .catch(() => {});
    const off = subscribeNotifications(
      userId,
      (n) => setItems((cur) => mergeById([n], cur)),
      (n) => setItems((cur) => cur.map((x) => (x.id === n.id ? n : x))),
    );
    return () => {
      live = false;
      off();
    };
  }, [userId]);

  if (!userId) return null;
  const unread = items.filter((n) => n.read_at === null).length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}
      style={s.btn}
      onPress={() => router.push('/notifications' as any)}
    >
      <Ionicons name="notifications-outline" size={24} color={theme.palette.ink} />
      {unread > 0 && (
        <View style={s.badge}>
          <Text style={s.badgeText}>{unread}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Une listas sin duplicar por id; gana la primera aparición y el resultado queda por fecha descendente. */
function mergeById(first: AppNotification[], rest: AppNotification[]): AppNotification[] {
  const map = new Map<string, AppNotification>();
  for (const n of [...first, ...rest]) if (!map.has(n.id)) map.set(n.id, n);
  return [...map.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

const s = StyleSheet.create({
  btn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: theme.colors.lost, alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
