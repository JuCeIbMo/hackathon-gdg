/// <reference lib="deno.ns" />
import { assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps } from './handler.ts';
import { createAiClient } from '../_shared/ai.ts';
import { cleanup, fakeFetchImages, makePet, makeUser, noPush, testDb } from '../_shared/testdb.ts';

const db = await testDb();
const ai = createAiClient((k) => (k === 'AI_MOCK' ? '1' : undefined));

const deps = (userId: string | null, service = false): Deps => ({
  db, ai, push: noPush, fetchImages: fakeFetchImages,
  getCaller: () => Promise.resolve({ userId, service }),
});
const post = (petId: string) =>
  new Request('http://x/process-pet', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pet_id: petId }) });
const run = async (petId: string, d: Deps) => {
  const res = await handle(post(petId), d);
  return { status: res.status, body: await res.json() };
};
const notifCount = async (users: string[]) =>
  (await db.from('notifications').select('id', { count: 'exact', head: true }).in('user_id', users)).count ?? 0;

async function scenario() {
  const a = await makeUser(db);
  const b = await makeUser(db);
  const lost = await makePet(db, a, { name: 'Roquito', status: 'lost' });
  const found = await makePet(db, b, { name: 'Encontrado', status: 'found' });
  return { a, b, lost, found };
}

Deno.test('perdida + encontrada con la misma foto: 1 match pending, 2 notificaciones; idempotente y respeta dismissed', async () => {
  const { a, b, lost, found } = await scenario();
  try {
    assertEquals((await run(lost, deps(a))).body, { matches: 0, alerted: 0 }); // aún no hay encontradas con embedding
    const r = await run(found, deps(b));
    assertEquals(r.status, 200);
    assertEquals(r.body.matches, 1);
    const { data: ms } = await db.from('matches').select('*').eq('lost_pet_id', lost);
    assertEquals(ms!.length, 1);
    assertEquals(ms![0].score, 93);
    assertEquals(ms![0].status, 'pending');
    assertEquals(await notifCount([a, b]), 2);
    const { data: ns } = await db.from('notifications').select('user_id,title,body,type,match_id').in('user_id', [a, b]);
    const forA = ns!.find((n) => n.user_id === a)!;
    assertEquals(forA.title, '¡Puede que encontraron a Roquito!');
    assertEquals(forA.body, '93% de coincidencia. Toca para ver.');
    assertEquals(ns!.find((n) => n.user_id === b)!.title, 'Esta mascota podría ser Roquito');

    assertEquals((await run(found, deps(b))).body.matches, 0);
    assertEquals(await notifCount([a, b]), 2);

    await db.from('matches').update({ status: 'dismissed' }).eq('id', ms![0].id);
    assertEquals((await run(found, deps(b))).body.matches, 0);
    assertEquals(await notifCount([a, b]), 2);
  } finally {
    await cleanup(db, [a, b]);
  }
});

Deno.test('mascota en adopción responde matches 0', async () => {
  const a = await makeUser(db);
  try {
    const p = await makePet(db, a, { status: 'adoption' });
    assertEquals((await run(p, deps(a))).body, { matches: 0, alerted: 0 });
  } finally {
    await cleanup(db, [a]);
  }
});

Deno.test('mismo dueño en las dos publicaciones: matches 0', async () => {
  const a = await makeUser(db);
  try {
    await makePet(db, a, { status: 'lost' });
    const f = await makePet(db, a, { status: 'found' });
    assertEquals((await run(f, deps(a))).body.matches, 0);
  } finally {
    await cleanup(db, [a]);
  }
});

Deno.test('sin JWT o con JWT de otro usuario responde 403; service_role pasa', async () => {
  const { a, b, found } = await scenario();
  try {
    assertEquals((await run(found, deps(null))).status, 403);
    assertEquals((await run(found, deps(a))).status, 403);
    assertEquals((await run(found, deps(null, true))).status, 200);
  } finally {
    await cleanup(db, [a, b]);
  }
});

Deno.test('si la IA falla no revienta: responde 200 con ceros', async () => {
  const a = await makeUser(db);
  try {
    const p = await makePet(db, a);
    const broken = { ...ai, describePet: () => Promise.reject(new Error('boom')) };
    assertEquals((await run(p, { ...deps(a), ai: broken })).body, { matches: 0, alerted: 0 });
  } finally {
    await cleanup(db, [a]);
  }
});
