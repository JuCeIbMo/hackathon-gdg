/// <reference lib="deno.ns" />
import { assertEquals } from 'jsr:@std/assert@1';
import { notify, type PushSender, type NotifyDb } from './notify.ts';

function fakeDb(subs: { id: string; subscription: unknown }[]) {
  const inserted: unknown[] = [];
  const deleted: string[] = [];
  const db: NotifyDb = {
    insertNotification: (row) => { inserted.push(row); return Promise.resolve(); },
    listSubscriptions: () => Promise.resolve(subs),
    deleteSubscription: (id) => { deleted.push(id); return Promise.resolve(); },
  };
  return { db, inserted, deleted };
}
const n = { userId: 'u1', type: 'match' as const, title: 'Posible coincidencia', body: 'b', matchId: 'm1' };

Deno.test('si el push lanza error, la fila igual se inserta', async () => {
  const { db, inserted, deleted } = fakeDb([{ id: 's1', subscription: {} }]);
  const push: PushSender = { send: () => Promise.reject(new Error('boom')) };
  await notify(db, push, n);
  assertEquals(inserted.length, 1);
  assertEquals(deleted, []);
});

Deno.test('410 y 404 borran la suscripción', async () => {
  const { db, deleted } = fakeDb([{ id: 's1', subscription: {} }, { id: 's2', subscription: {} }, { id: 's3', subscription: {} }]);
  const codes: Record<string, number> = { s1: 410, s2: 404, s3: 201 };
  let i = 0;
  const ids = ['s1', 's2', 's3'];
  const push: PushSender = { send: () => Promise.resolve({ statusCode: codes[ids[i++]] }) };
  await notify(db, push, n);
  assertEquals(deleted.sort(), ['s1', 's2']);
});

Deno.test('con 2 suscripciones envía 2 mensajes con url al match', async () => {
  const { db } = fakeDb([{ id: 's1', subscription: { a: 1 } }, { id: 's2', subscription: { a: 2 } }]);
  const sent: string[] = [];
  const push: PushSender = { send: (_s, p) => { sent.push(p); return Promise.resolve({ statusCode: 201 }); } };
  await notify(db, push, n);
  assertEquals(sent.length, 2);
  assertEquals(JSON.parse(sent[0]), { title: 'Posible coincidencia', body: 'b', url: '/match/m1' });
});

Deno.test('url a la mascota cuando no hay match', async () => {
  const { db } = fakeDb([{ id: 's1', subscription: {} }]);
  const sent: string[] = [];
  const push: PushSender = { send: (_s, p) => { sent.push(p); return Promise.resolve({ statusCode: 201 }); } };
  await notify(db, push, { userId: 'u1', type: 'sighting', title: 't', petId: 'p9' });
  assertEquals(JSON.parse(sent[0]).url, '/pet/p9');
});

Deno.test('si el insert falla, notify lanza y no envía push', async () => {
  const { db } = fakeDb([{ id: 's1', subscription: {} }]);
  db.insertNotification = () => Promise.reject(new Error('db'));
  let sent = 0;
  const push: PushSender = { send: () => { sent++; return Promise.resolve({ statusCode: 201 }); } };
  let threw = false;
  try { await notify(db, push, n); } catch { threw = true; }
  assertEquals(threw, true);
  assertEquals(sent, 0);
});
