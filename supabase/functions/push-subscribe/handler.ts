import { corsPreflight, json } from '../_shared/http.ts';

export interface Deps {
  /** Devuelve el id del usuario del JWT, o null si falta o es inválido. */
  getUserId(req: Request): Promise<string | null>;
  /**
   * Upsert por endpoint. Decisión de seguridad: si el endpoint ya existía (aunque fuera de otro
   * usuario) se reasigna al llamador autenticado. Un endpoint push es un secreto del navegador:
   * solo quien lo posee puede enviarlo, y el caso real es el mismo navegador cambiando de cuenta.
   * El user_id siempre sale del JWT, nunca del body.
   */
  upsertSubscription(row: { user_id: string; endpoint: string; subscription: unknown }): Promise<void>;
}

function validSubscription(x: any): x is { endpoint: string; keys: { p256dh: string; auth: string } } {
  return (
    x && typeof x.endpoint === 'string' && x.endpoint.length <= 2048 && x.endpoint.startsWith('https://') &&
    x.keys && typeof x.keys.p256dh === 'string' && typeof x.keys.auth === 'string'
  );
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const pre = corsPreflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const userId = await deps.getUserId(req);
  if (!userId) return json({ error: 'unauthorized' }, 401);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const subscription = body?.subscription;
  if (!validSubscription(subscription)) return json({ error: 'invalid_subscription' }, 400);

  try {
    await deps.upsertSubscription({ user_id: userId, endpoint: subscription.endpoint, subscription });
    return json({ ok: true });
  } catch (e) {
    console.error('push-subscribe', e);
    return json({ error: 'server_error' }, 500);
  }
}
