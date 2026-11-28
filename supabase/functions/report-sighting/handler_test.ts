/// <reference lib="deno.ns" />
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { handle, type Deps, type PetRow, type SightingRow } from './handler.ts';
import { createAiClient } from '../_shared/ai.ts';
import type { PushSender } from '../_shared/notify.ts';

const ai = createAiClient((k) => (k === 'AI_MOCK' ? '1' : undefined));
const img = { mimeType: 'image/jpeg', base64: btoa('foto-de-perro-1') };
const PET: PetRow = { id: 'p1', owner_id: 'owner1', name: 'Luna', status: 'lost', photos: ['http://x/luna.jpg'], ai_description: null };

function setup(pet: PetRow | null = PET) {
  const sightings: SightingRow[] = [];
  const notifications: Record<string, unknown>[] = [];
  const pushes: string[] = [];
  const push: PushSender = { send: (_s, p) => { pushes.push(p); return Promise.resolve({ statusCode: 201 }); } };
  const deps: Deps = {
    ai, push, salt: 's',
    db: {
      getPet: (id) => Promise.resolve(pet && pet.id === id ? pet : null),
      countRecentByIp: (h) => Promise.resolve(sightings.filter((s) => s.ip_hash === h).length),
      uploadPhoto: () => Promise.resolve('http://x/s.jpg'),
      insertSighting: (row) => { sightings.push(row); return Promise.resolve(`s${sightings.length}`); },
      insertNotification: (row) => { notifications.push(row); return Promise.resolve(); },
      listSubscriptions: () => Promise.resolve([{ id: 'sub1', subscription: {} }]),
      deleteSubscription: () => Promise.resolve(),
    },
    getUserId: () => Promise.resolve(null),
    fetchImages: () => Promise.resolve([img]),
  };
  return { deps, sightings, notifications, pushes };
}

const post = (body: unknown, ip = '1.1.1.1') =>
  new Request('http://x/report-sighting', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
const base = { pet_id: 'p1', lat: -21.53, lng: -64.73 };

Deno.test('anónimo sin imagen: 200 y notifica al dueño', async () => {
  const { deps, notifications, pushes, sightings } = setup();
  const res = await handle(post({ ...base, reporter_name: 'Ana' }), deps);
  assertEquals(res.status, 200);
  assertEquals((await res.json()).id, 's1');
  assertEquals(sightings[0].reporter_id, null);
  assertEquals(sightings[0].ai_confidence, null);
  assertEquals(notifications.length, 1);
  assertEquals(notifications[0].user_id, 'owner1');
  assertEquals(notifications[0].type, 'sighting');
  assertEquals(notifications[0].title, 'Alguien vio a Luna');
  assertEquals(notifications[0].body, 'Toca para ver dónde');
  assertEquals(pushes.length, 1);
});

Deno.test('la nota viaja en el cuerpo de la notificación', async () => {
  const { deps, notifications } = setup();
  await handle(post({ ...base, note: 'Cerca del mercado' }), deps);
  assertEquals(notifications[0].body, 'Cerca del mercado');
});

Deno.test('el sexto en 10 min desde la misma IP devuelve 429', async () => {
  const { deps } = setup();
  for (let i = 0; i < 5; i++) assertEquals((await handle(post(base), deps)).status, 200);
  assertEquals((await handle(post(base), deps)).status, 429);
  assertEquals((await handle(post(base, '2.2.2.2'), deps)).status, 200);
});

Deno.test('mascota found o inexistente devuelve 404', async () => {
  const found = setup({ ...PET, status: 'found' });
  assertEquals((await handle(post(base), found.deps)).status, 404);
  assertEquals((await handle(post({ ...base, pet_id: 'nope' }), setup().deps)).status, 404);
});

Deno.test('misma imagen que la mascota: ai_confidence 93', async () => {
  const { deps, sightings } = setup();
  const res = await handle(post({ ...base, image: img }), deps);
  assertEquals(res.status, 200);
  assertEquals(sightings[0].ai_confidence, 93);
  assertEquals(sightings[0].photo_url, 'http://x/s.jpg');
});

Deno.test('IA caída: se guarda igual con ai_confidence null', async () => {
  const { deps, sightings } = setup();
  deps.ai = { ...ai, describePet: () => Promise.reject(new Error('boom')) };
  assertEquals((await handle(post({ ...base, image: img }), deps)).status, 200);
  assertEquals(sightings[0].ai_confidence, null);
});

Deno.test('validaciones: nota larga, ubicación inválida', async () => {
  const { deps } = setup();
  assertEquals((await handle(post({ ...base, note: 'x'.repeat(281) }), deps)).status, 400);
  assertEquals((await handle(post({ pet_id: 'p1', lat: 999, lng: 0 }), deps)).status, 400);
  assert((await handle(post({ ...base, lat: 'a' }), deps)).status === 400);
});
