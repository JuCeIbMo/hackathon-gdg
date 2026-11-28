/// <reference lib="deno.ns" />
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps } from './handler.ts';
import { createAiClient } from '../_shared/ai.ts';
import { cleanup, fakeFetchImages, makePet, makeUser, testDb } from '../_shared/testdb.ts';
import { handle as processPet } from '../process-pet/handler.ts';
import { noPush } from '../_shared/testdb.ts';

const db = await testDb();
const ai = createAiClient((k) => (k === 'AI_MOCK' ? '1' : undefined));
const deps: Deps = { db, ai, fetchImages: fakeFetchImages };
const post = (body: unknown) =>
  new Request('http://x/ai-match', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function seedLost(owner: string, n: number) {
  const urls: string[] = [];
  for (let i = 0; i < n; i++) {
    const url = `https://fotos.test/perdida-${crypto.randomUUID()}.jpg`;
    urls.push(url);
    // El mock deduce la especie de la foto: la publicación debe coincidir con ella.
    const { species } = await ai.describePet(await fakeFetchImages([url]));
    const id = await makePet(db, owner, { name: `Perdida ${i}`, status: 'lost', species, photos: [url] });
    await processPet(
      new Request('http://x', { method: 'POST', body: JSON.stringify({ pet_id: id }) }),
      { db, ai, push: noPush, fetchImages: fakeFetchImages, getCaller: () => Promise.resolve({ userId: null, service: true }) },
    );
  }
  return urls;
}

Deno.test('con 5 perdidas, la foto de una devuelve como máximo 3, ordenadas, y la primera con score 93', async () => {
  const owner = await makeUser(db);
  try {
    // Solo cuentan las mascotas de este test: el resto de la DB puede tener otras perdidas.
    const urls = await seedLost(owner, 5);
    const photo = (await fakeFetchImages([urls[2]]))[0];
    const res = await handle(post({ image: photo }), deps);
    assertEquals(res.status, 200);
    const body = await res.json();
    assert(body.results.length <= 3 && body.results.length >= 1);
    assertEquals(body.results[0].score, 93);
    assertEquals(body.results[0].pet.photos[0], urls[2]);
    const scores = body.results.map((r: any) => r.score);
    assertEquals(scores, [...scores].sort((a: number, b: number) => b - a));
    assert(!('embedding' in body.results[0].pet));
  } finally {
    await cleanup(db, [owner]);
  }
});

Deno.test('sin candidatos devuelve results vacío', async () => {
  const empty: Deps = { ...deps, db: { rpc: () => Promise.resolve({ data: [], error: null }) } as any };
  const res = await handle(post({ image: { mimeType: 'image/jpeg', base64: btoa('nada') } }), empty);
  assertEquals((await res.json()).results, []);
});

Deno.test('si la IA falla devuelve 502', async () => {
  const broken = { ...ai, describePet: () => Promise.reject(new Error('boom')) };
  const res = await handle(post({ image: { mimeType: 'image/jpeg', base64: btoa('x') } }), { ...deps, ai: broken });
  assertEquals(res.status, 502);
});

Deno.test('sin imagen devuelve 400', async () => {
  assertEquals((await handle(post({}), deps)).status, 400);
});
