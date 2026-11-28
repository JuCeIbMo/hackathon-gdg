import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { MAX_IMAGE_BASE64_CHARS } from '../_shared/constants.ts';
import { corsPreflight, json } from '../_shared/http.ts';
import { notify, type PushSender } from '../_shared/notify.ts';

export interface Deps {
  db: SupabaseClient;
  push: PushSender;
  getUserId(req: Request): Promise<string | null>;
}

const DEDUPE_HOURS = 24;

function decode(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const pre = corsPreflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const uid = await deps.getUserId(req);
  if (!uid) return json({ error: 'unauthorized' }, 401);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const { lost_pet_id: lostId, image } = body ?? {};
  const score = Math.round(Number(body?.score));
  const reasons: string[] = Array.isArray(body?.reasons) ? body.reasons.filter((r: unknown) => typeof r === 'string').slice(0, 6) : [];
  const lat = typeof body?.lat === 'number' ? body.lat : null;
  const lng = typeof body?.lng === 'number' ? body.lng : null;
  if (
    typeof lostId !== 'string' || !Number.isFinite(score) || score < 0 || score > 100 ||
    !image || typeof image.base64 !== 'string' || !image.base64 || image.base64.length > MAX_IMAGE_BASE64_CHARS ||
    typeof image.mimeType !== 'string' || !/^image\//.test(image.mimeType)
  ) return json({ error: 'invalid_body' }, 400);

  const { db } = deps;
  try {
    const { data: lost, error: lostErr } = await db.from('pets').select('id, owner_id, name, status').eq('id', lostId).maybeSingle();
    if (lostErr) throw lostErr;
    if (!lost || lost.status !== 'lost') return json({ error: 'not_found' }, 404);
    if (lost.owner_id === uid) return json({ error: 'own_pet' }, 400);

    const since = new Date(Date.now() - DEDUPE_HOURS * 3600_000).toISOString();
    const { data: prev, error: prevErr } = await db
      .from('matches').select('id').eq('lost_pet_id', lostId).eq('finder_id', uid).gt('created_at', since)
      .order('created_at', { ascending: false }).limit(1);
    if (prevErr) throw prevErr;
    if (prev && prev.length > 0) return json({ match_id: prev[0].id });

    const path = `finders/${uid}/${crypto.randomUUID()}.jpg`;
    const { error: upErr } = await db.storage.from('pet-photos').upload(path, decode(image.base64), {
      contentType: image.mimeType, upsert: false,
    });
    if (upErr) throw upErr;
    const photoUrl = db.storage.from('pet-photos').getPublicUrl(path).data.publicUrl;

    const { data: prof } = await db.from('profiles').select('phone').eq('id', uid).maybeSingle();
    const phone = prof?.phone ?? (typeof body?.phone === 'string' && body.phone.trim() ? body.phone.trim() : null);

    const { data: match, error: insErr } = await db.from('matches').insert({
      lost_pet_id: lostId, found_pet_id: null, finder_id: uid, finder_photo_url: photoUrl, finder_phone: phone,
      finder_lat: lat, finder_lng: lng, score, reasons, status: 'pending',
    }).select('id').single();
    if (insErr) throw insErr;

    await notify(db, deps.push, {
      userId: lost.owner_id, type: 'found_report', petId: lost.id, matchId: match.id,
      title: `¡Encontraron a ${lost.name}!`,
      body: `Alguien encontró una mascota con ${score}% de coincidencia.`,
    });
    return json({ match_id: match.id });
  } catch (e) {
    console.error('report-found', e);
    return json({ error: 'server_error' }, 500);
  }
}
