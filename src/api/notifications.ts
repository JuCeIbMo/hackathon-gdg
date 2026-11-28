import { supabase } from './supabase';
import type { AppNotification } from '@/types';

export async function listNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function markAllRead(): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .is('read_at', null);
  if (error) throw error;
}

/** Escucha nuevas notificaciones del usuario (y cambios, p. ej. lecturas). Devuelve la función para cancelar. */
export function subscribeNotifications(
  userId: string,
  onInsert: (n: AppNotification) => void,
  onUpdate?: (n: AppNotification) => void,
): () => void {
  const channel = supabase
    // Nombre único: la campana y la pantalla de notificaciones se suscriben a la vez.
    .channel(`notifications:${userId}:${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      (p) => onInsert(p.new as AppNotification),
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
      (p) => onUpdate?.(p.new as AppNotification),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** Ruta a la que lleva una notificación. */
export function notificationHref(n: Pick<AppNotification, 'match_id' | 'pet_id'>): string | null {
  if (n.match_id) return `/match/${n.match_id}`;
  if (n.pet_id) return `/pet/${n.pet_id}`;
  return null;
}
