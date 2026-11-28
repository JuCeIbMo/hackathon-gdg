/// <reference lib="deno.ns" />
import { assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps } from './handler.ts';

const sub = { endpoint: 'https://push.example/abc', keys: { p256dh: 'k', auth: 'a' } };
const post = (body: unknown, auth?: string) =>
  new Request('http://x/push-subscribe', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
    body: JSON.stringify(body),
  });

function deps(userId: string | null) {
  const upserts: unknown[] = [];
  const d: Deps = {
    getUserId: () => Promise.resolve(userId),
    upsertSubscription: (row) => { upserts.push(row); return Promise.resolve(); },
  };
  return { d, upserts };
}

Deno.test('sin JWT responde 401', async () => {
  const { d, upserts } = deps(null);
  assertEquals((await handle(post({ subscription: sub }), d)).status, 401);
  assertEquals(upserts.length, 0);
});

Deno.test('JWT inválido responde 401', async () => {
  const { d } = deps(null);
  assertEquals((await handle(post({ subscription: sub }, 'Bearer mal'), d)).status, 401);
});

Deno.test('con JWT hace upsert por endpoint para el usuario del token', async () => {
  const { d, upserts } = deps('u1');
  const res = await handle(post({ subscription: sub, userId: 'otro' }, 'Bearer ok'), d);
  assertEquals(res.status, 200);
  assertEquals(upserts, [{ user_id: 'u1', endpoint: sub.endpoint, subscription: sub }]);
});

Deno.test('suscripción inválida responde 400', async () => {
  const { d } = deps('u1');
  assertEquals((await handle(post({ subscription: { endpoint: 'http://inseguro' } }, 'Bearer ok'), d)).status, 400);
  assertEquals((await handle(post({}, 'Bearer ok'), d)).status, 400);
});
