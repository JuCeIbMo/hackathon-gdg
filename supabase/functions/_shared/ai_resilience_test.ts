/// <reference lib="deno.ns" />
import { assert, assertEquals } from 'jsr:@std/assert@1';
import type { AiClient, ImagePart } from './ai.ts';
import { createAiClient } from './ai.ts';
import { imageSha256, withCache } from './ai_cache.ts';
import { createGeminiClient, looksEnglish } from './gemini.ts';
import { cosToScore, localCompare } from './local_compare.ts';
import type { AiDescription } from './types.ts';

const desc = (over: Partial<AiDescription> = {}): AiDescription => ({
  species: 'dog', breed_guess: 'mestizo', colors: ['café', 'blanco'], size: 'medium', coat: 'pelo corto',
  estimated_age: 'adulto', distinctive_marks: ['mancha blanca en el pecho'], collar: 'collar rojo',
  suggested_description: 'Perro café', ...over,
});

const okBody = (d: AiDescription) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(d) }] } }] }), { status: 200 });

Deno.test('cadena de modelos: el primero expira, responde el segundo', async () => {
  const calls: string[] = [];
  const fakeFetch = ((url: string, init: RequestInit) => {
    const model = url.match(/models\/([^:]+):/)![1];
    calls.push(model);
    if (model === 'm1') {
      return new Promise((_, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError'))));
    }
    return Promise.resolve(okBody(desc({ breed_guess: `de-${model}` })));
  }) as unknown as typeof fetch;
  const env = (k: string) => ({ GEMINI_API_KEY: 'x', GEMINI_MODEL: 'm1', GEMINI_FALLBACK_MODELS: 'm2,m3', AI_TIMEOUT_MS: '50' } as Record<string, string>)[k];
  const out = await createGeminiClient(env, fakeFetch).describePet([{ mimeType: 'image/jpeg', base64: btoa('a') }]);
  assertEquals(out.breed_guess, 'de-m2');
  assertEquals(calls, ['m1', 'm2']);
});

Deno.test('cadena de modelos: 503 y 404 pasan al siguiente; si todos fallan lanza', async () => {
  const fakeFetch = (() => Promise.resolve(new Response('high demand', { status: 503 }))) as unknown as typeof fetch;
  const env = (k: string) => ({ GEMINI_API_KEY: 'x', GEMINI_MODEL: 'a', GEMINI_FALLBACK_MODELS: 'b' } as Record<string, string>)[k];
  let threw = false;
  await createGeminiClient(env, fakeFetch).describePet([{ mimeType: 'image/jpeg', base64: btoa('a') }]).catch(() => (threw = true));
  assert(threw);
});

Deno.test('comparePets: si Gemini falla, compara localmente con embeddings', async () => {
  const fakeFetch = ((url: string) => {
    if (url.includes(':embedContent')) {
      return Promise.resolve(new Response(JSON.stringify({ embedding: { values: Array(768).fill(0.1) } }), { status: 200 }));
    }
    return Promise.resolve(new Response('x', { status: 500 }));
  }) as unknown as typeof fetch;
  const env = (k: string) => ({ GEMINI_API_KEY: 'x', GEMINI_FALLBACK_MODELS: '' } as Record<string, string>)[k];
  const [s] = await createGeminiClient(env, fakeFetch).comparePets(
    { images: [], description: desc() }, [{ id: 'c1', images: [], description: desc() }],
  );
  assertEquals(s.id, 'c1');
  assertEquals(s.score, 95); // coseno 1
  assert(s.reasons.length >= 2);
});

function fakeDb() {
  const store = new Map<string, unknown>();
  let reads = 0;
  const db = {
    from: () => ({
      select: () => ({
        eq: (_c: string, v: string) => ({ maybeSingle: () => (reads++, Promise.resolve({ data: store.has(v) ? { description: store.get(v) } : null })) }),
      }),
      upsert: (row: { image_sha256: string; description: unknown }) => (store.set(row.image_sha256, row.description), Promise.resolve({ error: null })),
    }),
  };
  return { db: db as any, store, reads: () => reads };
}

Deno.test('caché: el segundo describe es un acierto y no llama a la IA', async () => {
  let aiCalls = 0;
  const inner = { describePet: () => (aiCalls++, Promise.resolve(desc())) } as unknown as AiClient;
  const { db, store } = fakeDb();
  const ai = withCache(inner, db);
  const imgs: ImagePart[] = [{ mimeType: 'image/jpeg', base64: btoa('bytes-de-foto') }];
  await ai.describePet(imgs);
  assertEquals(aiCalls, 1);
  assert(store.has(await imageSha256(imgs[0].base64)));
  const again = await ai.describePet(imgs);
  assertEquals(aiCalls, 1);
  assertEquals(again.species, 'dog');
});

Deno.test('caché: precargada, no hay ninguna llamada a la IA', async () => {
  const { db, store } = fakeDb();
  const b64 = btoa('otra-foto');
  store.set(await imageSha256(b64), desc({ breed_guess: 'precargado' }));
  const inner = { describePet: () => Promise.reject(new Error('no debe llamarse')) } as unknown as AiClient;
  const out = await withCache(inner, db).describePet([{ mimeType: 'image/jpeg', base64: b64 }]);
  assertEquals(out.breed_guess, 'precargado');
});

Deno.test('localCompare: puntaje calibrado y razones en español', () => {
  assertEquals(cosToScore(0.7), 30);
  assertEquals(cosToScore(0.85), 63);
  assertEquals(cosToScore(0.99), 95);
  const v = Array(768).fill(0).map((_, i) => (i === 0 ? 1 : 0));
  const [s] = localCompare({ description: desc() }, [{ id: 'a', description: desc({ colors: ['café'] }) }], { query: v, byId: { a: v } });
  assertEquals(s.score, 95);
  assert(s.reasons.includes('mismo color café'));
  assert(s.reasons.includes('mismo tamaño mediano'));
  assert(s.reasons.length >= 2 && s.reasons.length <= 4);
  const [t] = localCompare({ description: desc() }, [{ id: 'g', description: desc({ species: 'cat' }) }], { query: v, byId: { g: v } });
  assert(t.score <= 20);
});

Deno.test('mock: describe devuelve perro plausible y determinista', async () => {
  const mock = createAiClient((k) => (k === 'AI_MOCK' ? '1' : undefined));
  for (const s of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const d = await mock.describePet([{ mimeType: 'image/jpeg', base64: btoa(s) }]);
    assertEquals(d.species, 'dog');
    assertEquals(d.size, 'medium');
    assert(d.suggested_description.startsWith('Perro'));
    assert(d.colors[0] !== d.colors[1]);
    assertEquals(d, await mock.describePet([{ mimeType: 'image/jpeg', base64: btoa(s) }]));
  }
});

Deno.test('guardia de idioma: respuesta en inglés pasa al siguiente modelo', async () => {
  const fakeFetch = ((url: string) => {
    const m = url.match(/models\/([^:]+):/)![1];
    return Promise.resolve(okBody(desc({ suggested_description: m === 'm1' ? 'A dog with the brown fur and the red collar' : 'Perro café con collar rojo' })));
  }) as unknown as typeof fetch;
  const env = (k: string) => ({ GEMINI_API_KEY: 'x', GEMINI_MODEL: 'm1', GEMINI_FALLBACK_MODELS: 'm2' } as Record<string, string>)[k];
  const out = await createGeminiClient(env, fakeFetch).describePet([{ mimeType: 'image/jpeg', base64: btoa('a') }]);
  assertEquals(out.suggested_description, 'Perro café con collar rojo');
  assert(!looksEnglish('Perro mestizo de pelaje café y blanco, con collar rojo.'));
});
