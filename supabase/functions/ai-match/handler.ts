import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { descriptionToText, type AiClient, type ImagePart } from '../_shared/ai.ts';
import { MAX_IMAGE_BASE64_CHARS, SEARCH_MIN_SCORE, SEARCH_RESULTS } from '../_shared/constants.ts';
import { corsPreflight, json } from '../_shared/http.ts';
import type { AiDescription } from '../_shared/types.ts';

export interface Deps {
  db: SupabaseClient;
  ai: AiClient;
  fetchImages(urls: string[], max?: number): Promise<ImagePart[]>;
}

const CANDIDATES_K = 10;
const toVector = (v: number[]) => `[${v.join(',')}]`;

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const pre = corsPreflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const image = body?.image;
  if (
    !image || typeof image.base64 !== 'string' || typeof image.mimeType !== 'string' || !image.base64 ||
    image.base64.length > MAX_IMAGE_BASE64_CHARS || !/^image\//.test(image.mimeType)
  ) return json({ error: 'image_required' }, 400);

  try {
    const { db, ai } = deps;
    const description = await ai.describePet([image]);
    const embedding = await ai.embed(descriptionToText(description));
    const { data: near, error: nearErr } = await db.rpc('match_candidates', {
      query: toVector(embedding),
      target_status: 'lost',
      target_species: description.species === 'other' ? null : description.species,
      exclude_owner: null,
      k: CANDIDATES_K,
    });
    if (nearErr) throw nearErr;
    const ids = ((near ?? []) as { id: string }[]).map((r) => r.id);
    if (ids.length === 0) return json({ description, results: [] });

    const { data: cards, error: cardsErr } = await db.from('pet_cards').select('*').in('id', ids);
    if (cardsErr) throw cardsErr;
    const byId = new Map((cards ?? []).map((c: any) => [c.id as string, c]));

    const candidates = (await Promise.all(ids.map(async (id) => {
      const c = byId.get(id);
      if (!c?.ai_description) return null;
      return { id, images: await deps.fetchImages(c.photos ?? [], 1), description: c.ai_description as AiDescription };
    }))).filter((c): c is NonNullable<typeof c> => c !== null);
    if (candidates.length === 0) return json({ description, results: [] });

    const scored = await ai.comparePets({ images: [image], description }, candidates);
    const results = scored
      .filter((s) => s.score >= SEARCH_MIN_SCORE)
      .sort((a, b) => b.score - a.score)
      .slice(0, SEARCH_RESULTS)
      .map((s) => ({ pet: byId.get(s.id), score: s.score, reasons: s.reasons }));
    return json({ description, results });
  } catch (e) {
    console.error('ai-match', e);
    return json({ error: 'ai_unavailable' }, 502);
  }
}
