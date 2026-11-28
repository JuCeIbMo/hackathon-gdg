/// <reference lib="deno.ns" />
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps } from './handler.ts';
import { cleanup, makePet, makeUser, noPush, testDb } from '../_shared/testdb.ts';

const db = await testDb();
const deps = (uid: string | null): Deps => ({ db, push: noPush, getUserId: () => Promise.resolve(uid) });
const post = (body: unknown) =>
  new Request('http://x/report-found', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const payload = (lostId: string) => ({
  lost_pet_id: lostId, score: 93, reasons: ['mismo color'], image: { mimeType: 'image/jpeg', base64: btoa('foto-finder') },
});

Deno.test('sin JWT responde 401', async () => {
  assertEquals((await handle(post({}), deps(null))).status, 401);
});

Deno.test('primer aviso crea match y 1 notificación; el segundo dentro de 24 h devuelve el mismo id sin notificar', async () => {
  const owner = await makeUser(db);
  const finder = await makeUser(db, { phone: '71123456' });
  try {
    const lost = await makePet(db, owner, { name: 'Roquito' });
    const r1 = await handle(post(payload(lost)), deps(finder));
    assertEquals(r1.status, 200);
    const { match_id } = await r1.json();
    assert(match_id);
    const { data: m } = await db.from('matches').select('*').eq('id', match_id).single();
    assertEquals(m!.finder_id, finder);
    assertEquals(m!.found_pet_id, null);
    assertEquals(m!.finder_phone, '71123456');
    assert(m!.finder_photo_url.includes(`finders/${finder}/`));
    const count = async () => (await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', owner)).count;
    assertEquals(await count(), 1);
    const { data: n } = await db.from('notifications').select('*').eq('user_id', owner).single();
    assertEquals(n!.type, 'found_report');
    assertEquals(n!.title, '¡Encontraron a Roquito!');
    assertEquals(n!.body, 'Alguien encontró una mascota con 93% de coincidencia.');

    const r2 = await handle(post(payload(lost)), deps(finder));
    assertEquals((await r2.json()).match_id, match_id);
    assertEquals(await count(), 1);
  } finally {
    await cleanup(db, [owner, finder]);
  }
});

Deno.test('no se puede reportar la propia mascota', async () => {
  const owner = await makeUser(db);
  try {
    const lost = await makePet(db, owner);
    assertEquals((await handle(post(payload(lost)), deps(owner))).status, 400);
  } finally {
    await cleanup(db, [owner]);
  }
});
