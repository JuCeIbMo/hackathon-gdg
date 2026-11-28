/// <reference lib="deno.ns" />
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { handle } from './handler.ts';
import { createAiClient, type AiClient } from '../_shared/ai.ts';

const mock = createAiClient((k) => (k === 'AI_MOCK' ? '1' : undefined));
const img = { mimeType: 'image/jpeg', base64: btoa('foto-de-perro-1') };

const post = (body: unknown) =>
  new Request('http://x/ai-describe-pet', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

Deno.test('mock devuelve AiDescription válida', async () => {
  const res = await handle(post({ images: [img] }), { ai: mock });
  assertEquals(res.status, 200);
  const body = await res.json();
  assert(['dog', 'cat', 'other'].includes(body.species));
  assert(typeof body.suggested_description === 'string' && body.suggested_description.length > 10);
});

Deno.test('misma imagen, misma descripción', async () => {
  const a = await (await handle(post({ images: [img] }), { ai: mock })).json();
  const b = await (await handle(post({ images: [img] }), { ai: mock })).json();
  assertEquals(a.suggested_description, b.suggested_description);
});

Deno.test('sin imágenes devuelve 400', async () => {
  assertEquals((await handle(post({ images: [] }), { ai: mock })).status, 400);
  assertEquals((await handle(post({}), { ai: mock })).status, 400);
});

Deno.test('IA caída devuelve 502 ai_unavailable', async () => {
  const broken = { ...mock, describePet: () => Promise.reject(new Error('boom')) } as AiClient;
  const res = await handle(post({ images: [img] }), { ai: broken });
  assertEquals(res.status, 502);
  assertEquals((await res.json()).error, 'ai_unavailable');
});

Deno.test('OPTIONS devuelve CORS', async () => {
  const res = await handle(new Request('http://x/', { method: 'OPTIONS' }), { ai: mock });
  assert(res.headers.get('access-control-allow-origin'));
  assert(res.headers.get('access-control-allow-headers')?.includes('authorization'));
});

Deno.test('mock: embed 768 y comparePets', async () => {
  const v = await mock.embed('hola');
  assertEquals(v.length, 768);
  const d = await mock.describePet([img]);
  const r = await mock.comparePets({ images: [img], description: d }, [
    { id: 'same', images: [img], description: d },
    { id: 'other', images: [img], description: { ...d, suggested_description: 'otra cosa totalmente distinta', colors: ['verde'] } },
  ]);
  assertEquals(r.find((x) => x.id === 'same')!.score, 93);
  assertEquals(r.find((x) => x.id === 'other')!.score, 20);
});
