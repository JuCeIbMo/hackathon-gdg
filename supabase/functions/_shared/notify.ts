/// <reference lib="deno.ns" />
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type NotificationType = 'match' | 'nearby_lost' | 'sighting' | 'found_report';

export interface PushSender {
  send(subscription: unknown, payload: string): Promise<{ statusCode: number }>;
}

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  petId?: string;
  matchId?: string;
}

/** Acceso a datos mínimo que usa notify (permite probarlo sin base de datos). */
export interface NotifyDb {
  insertNotification(row: Record<string, unknown>): Promise<void>;
  listSubscriptions(userId: string): Promise<{ id: string; subscription: unknown }[]>;
  deleteSubscription(id: string): Promise<void>;
}

export function supabaseNotifyDb(db: SupabaseClient): NotifyDb {
  return {
    async insertNotification(row) {
      const { error } = await db.from('notifications').insert(row);
      if (error) throw error;
    },
    async listSubscriptions(userId) {
      const { data, error } = await db.from('push_subscriptions').select('id, subscription').eq('user_id', userId);
      if (error) throw error;
      return data ?? [];
    },
    async deleteSubscription(id) {
      const { error } = await db.from('push_subscriptions').delete().eq('id', id);
      if (error) throw error;
    },
  };
}

function urlFor(n: NotifyInput): string {
  if (n.matchId) return `/match/${n.matchId}`;
  if (n.petId) return `/pet/${n.petId}`;
  return '/notifications';
}

/**
 * Inserta la notificación y luego intenta el push a cada suscripción.
 * Los errores de push se registran y se tragan; 404/410 borran la suscripción.
 */
export async function notify(db: SupabaseClient | NotifyDb, push: PushSender, n: NotifyInput): Promise<void> {
  const store: NotifyDb = 'from' in db ? supabaseNotifyDb(db) : db;
  await store.insertNotification({
    user_id: n.userId,
    type: n.type,
    title: n.title,
    body: n.body ?? null,
    pet_id: n.petId ?? null,
    match_id: n.matchId ?? null,
  });

  let subs: { id: string; subscription: unknown }[] = [];
  try {
    subs = await store.listSubscriptions(n.userId);
  } catch (e) {
    console.error('notify: no se pudieron leer suscripciones', e);
    return;
  }
  const payload = JSON.stringify({ title: n.title, body: n.body, url: urlFor(n) });
  await Promise.all(subs.map(async (s) => {
    try {
      const { statusCode } = await push.send(s.subscription, payload);
      if (statusCode === 404 || statusCode === 410) await store.deleteSubscription(s.id);
    } catch (e) {
      const code = (e as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) {
        try { await store.deleteSubscription(s.id); } catch (e2) { console.error('notify: delete sub', e2); }
      } else {
        console.error('notify: push falló', e);
      }
    }
  }));
}

interface WebPushLib {
  setVapidDetails(subject: string, pub: string, priv: string): void;
  sendNotification(sub: unknown, payload: string): Promise<{ statusCode: number }>;
}

/** PushSender real sobre npm:web-push con claves VAPID del entorno de la función. */
export async function createPushSender(env: (k: string) => string | undefined): Promise<PushSender> {
  const pub = env('VAPID_PUBLIC_KEY');
  const priv = env('VAPID_PRIVATE_KEY');
  const subject = env('VAPID_SUBJECT') ?? 'mailto:soporte@roquito.app';
  if (!pub || !priv) {
    return { send: () => Promise.reject(new Error('VAPID no configurado')) };
  }
  try {
    const mod = (await import('npm:web-push@4')) as unknown as { default?: WebPushLib } & WebPushLib;
    // Según el runtime, el módulo CJS llega en `default` o directamente en el namespace.
    const webpush = mod.default ?? mod;
    webpush.setVapidDetails(subject, pub, priv);
    return { send: (sub, payload) => webpush.sendNotification(sub, payload) };
  } catch (e) {
    // Un push que no arranca nunca debe tumbar la función: la notificación en la app ya se guardó.
    console.error('notify: web-push no disponible', e);
    return { send: () => Promise.reject(new Error('web-push no disponible')) };
  }
}
