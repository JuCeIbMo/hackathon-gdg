import { Platform } from 'react-native';
import { supabase } from './supabase';

export type PushResult = 'granted' | 'denied' | 'unsupported';

export function pushSupported(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function pushPermission(): NotificationPermission | 'unsupported' {
  return pushSupported() ? Notification.permission : 'unsupported';
}

function urlBase64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const padded = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Pide permiso, suscribe en el navegador y registra la suscripción en `push-subscribe`. */
export async function enableWebPush(): Promise<PushResult> {
  const vapid = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;
  if (!pushSupported() || !vapid) return 'unsupported';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapid) }));

  const { error } = await supabase.functions.invoke('push-subscribe', { body: { subscription: sub.toJSON() } });
  if (error) throw error;
  return 'granted';
}
