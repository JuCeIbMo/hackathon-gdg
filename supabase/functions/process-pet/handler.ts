import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { descriptionToText, type AiClient, type ImagePart } from '../_shared/ai.ts';
import { formatDistance } from '../_shared/geo.ts';
import { corsPreflight, json } from '../_shared/http.ts';
import { notify, type PushSender } from '../_shared/notify.ts';
import type { AiDescription } from '../_shared/types.ts';

export const MATCH_MIN_SCORE = 70;
export const CANDIDATES_K = 10;

export interface Caller { userId: string | null; service: boolean }
export interface Deps {
  db: SupabaseClient;
  ai: AiClient;
  push: PushSender;
  getCaller(req: Request): Promise<Caller>;
  fetchImages(urls: string[], max?: number): Promise<ImagePart[]>;
}

export const toVector = (v: number[]) => `[${v.join(',')}]`;

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const pre = corsPreflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const caller = await deps.getCaller(req);
  if (!caller.service && !caller.userId) return json({ error: 'forbidden' }, 403);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const petId = body?.pet_id;
  if (typeof petId !== 'string' || !petId) return json({ error: 'pet_id_required' }, 400);

  const { db, ai } = deps;
  const { data: pet, error: petErr } = await db.from('pets').select('*').eq('id', petId).maybeSingle();
  if (petErr) {
    console.error('process-pet: leer mascota', petErr);
    return json({ error: 'server_error' }, 500);
  }
  if (!pet) return json({ error: 'not_found' }, 404);
  if (!caller.service && pet.owner_id !== caller.userId) return json({ error: 'forbidden' }, 403);

  if (!['lost', 'found'].includes(pet.status) || !pet.photos?.length) return json({ matches: 0, alerted: 0 });

  let matches = 0;
  let alerted = 0;

  // 1) Imágenes y descripción (la alerta usa el color; si la IA falla se alerta igual sin color).
  let images: ImagePart[] = [];
  let description = pet.ai_description as AiDescription | null;
  try {
    images = await deps.fetchImages(pet.photos, 2);
    if (!description) {
      description = await ai.describePet(images);
      const { error } = await db.from('pets').update({ ai_description: description }).eq('id', pet.id);
      if (error) throw error;
    }
  } catch (e) {
    console.error('process-pet: descripción', e);
  }

  // 2) Alerta vecinal (no depende de la IA).
  try {
    alerted = await alertNeighbours(deps, pet, description);
  } catch (e) {
    console.error('process-pet: alerta vecinal', e);
  }

  // 3) Embedding y matching.
  if (description) {
    try {
      matches = await runMatching(deps, pet, images, description);
    } catch (e) {
      // La IA o el matching pueden fallar sin tumbar el resto.
      console.error('process-pet: matching', e);
    }
  }

  return json({ matches, alerted });
}

const SPECIES_ES: Record<string, string> = { dog: 'perro', cat: 'gato', other: 'mascota' };

/** Avisa una sola vez a los vecinos cuyo radio cubre la ubicación de la mascota perdida. */
async function alertNeighbours(deps: Deps, pet: any, description: AiDescription | null): Promise<number> {
  if (pet.status !== 'lost' || pet.lat == null || pet.lng == null || pet.alerted_at) return 0;
  const { db } = deps;
  // Reserva atómica: si dos procesos corren a la vez, solo uno alerta.
  const { data: claimed, error: claimErr } = await db
    .from('pets').update({ alerted_at: new Date().toISOString() }).eq('id', pet.id).is('alerted_at', null).select('id');
  if (claimErr) throw claimErr;
  if (!claimed || claimed.length === 0) return 0;

  const { data: near, error } = await db.rpc('profiles_within_radius', { lat: pet.lat, lng: pet.lng, exclude: pet.owner_id });
  if (error) throw error;
  const what = [SPECIES_ES[pet.species] ?? 'mascota', description?.colors?.[0]].filter(Boolean).join(' ');
  let n = 0;
  for (const p of (near ?? []) as { id: string; distance_km: number }[]) {
    try {
      await notify(db, deps.push, {
        userId: p.id, type: 'nearby_lost', petId: pet.id,
        title: `🚨 Se perdió ${pet.name}, ${what}, a ${formatDistance(p.distance_km)} de ti`,
        body: 'Toca para ver la publicación y ayudar.',
      });
      n++;
    } catch (e) {
      console.error('process-pet: notificar vecino', e);
    }
  }
  return n;
}

async function runMatching(deps: Deps, pet: any, images: ImagePart[], description: AiDescription): Promise<number> {
  const { db, ai } = deps;
  let embedding: number[];
  try {
    embedding = await ai.embed(descriptionToText(description));
  } catch (e) {
    // La mascota ya está guardada; sin embedding simplemente no hay matching.
    console.error('process-pet: embed falló, se omite el matching', e);
    return 0;
  }
  const { error: embErr } = await db.from('pets').update({ embedding: toVector(embedding) }).eq('id', pet.id);
  if (embErr) throw embErr;

  const targetStatus = pet.status === 'lost' ? 'found' : 'lost';
  const { data: near, error: nearErr } = await db.rpc('match_candidates', {
    query: toVector(embedding),
    target_status: targetStatus,
    target_species: pet.species,
    exclude_owner: pet.owner_id,
    k: CANDIDATES_K,
  });
  if (nearErr) throw nearErr;
  const ids = ((near ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return 0;

  const { data: rows, error: rowsErr } = await db
    .from('pets').select('id, owner_id, name, photos, ai_description').in('id', ids);
  if (rowsErr) throw rowsErr;
  const byId = new Map((rows ?? []).map((r: any) => [r.id as string, r]));

  const candidates = await Promise.all(ids.map(async (id) => {
    const c = byId.get(id);
    if (!c?.ai_description) return null;
    return { id, images: await deps.fetchImages(c.photos ?? [], 1), description: c.ai_description as AiDescription };
  }));
  const valid = candidates.filter((c): c is NonNullable<typeof c> => c !== null);
  if (valid.length === 0) return 0;

  const scored = await ai.comparePets({ images, description }, valid);
  let created = 0;
  for (const s of scored) {
    if (s.score < MATCH_MIN_SCORE) continue;
    const other = byId.get(s.id)!;
    const lost = pet.status === 'lost' ? pet : other;
    const found = pet.status === 'lost' ? other : pet;
    const { data: inserted, error } = await db
      .from('matches')
      .upsert(
        { lost_pet_id: lost.id, found_pet_id: found.id, score: s.score, reasons: s.reasons },
        { onConflict: 'lost_pet_id,found_pet_id', ignoreDuplicates: true },
      )
      .select('id');
    if (error) {
      console.error('process-pet: insertar match', error);
      continue;
    }
    if (!inserted || inserted.length === 0) continue; // ya existía: sin avisos repetidos
    created++;
    const matchId = inserted[0].id as string;
    await notify(db, deps.push, {
      userId: lost.owner_id, type: 'match', petId: lost.id, matchId,
      title: `¡Puede que encontraron a ${lost.name}!`,
      body: `${s.score}% de coincidencia. Toca para ver.`,
    });
    await notify(db, deps.push, {
      userId: found.owner_id, type: 'match', petId: found.id, matchId,
      title: `Esta mascota podría ser ${lost.name}`,
      body: `Está publicada como perdida. ${s.score}% de coincidencia.`,
    });
  }
  return created;
}
