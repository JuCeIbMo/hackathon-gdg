import type { AiClient, ImagePart } from '../_shared/ai.ts';
import { MAX_IMAGE_BASE64_CHARS } from '../_shared/constants.ts';
import { corsPreflight, json } from '../_shared/http.ts';
import { notify, type NotifyDb, type PushSender } from '../_shared/notify.ts';
import type { AiDescription } from '../_shared/types.ts';

export const MAX_PER_WINDOW = 5;
export const WINDOW_MS = 10 * 60_000;
export const MAX_NOTE = 280;

export interface PetRow {
  id: string;
  owner_id: string;
  name: string;
  status: string;
  photos: string[];
  ai_description: AiDescription | null;
}

export interface SightingRow {
  pet_id: string;
  reporter_id: string | null;
  reporter_name: string | null;
  reporter_phone: string | null;
  photo_url: string | null;
  lat: number;
  lng: number;
  note: string | null;
  seen_at: string;
  ai_confidence: number | null;
  ip_hash: string;
}

export interface SightingDb extends NotifyDb {
  getPet(id: string): Promise<PetRow | null>;
  countRecentByIp(ipHash: string, sinceIso: string): Promise<number>;
  uploadPhoto(img: ImagePart): Promise<string>;
  insertSighting(row: SightingRow): Promise<string>;
}

export interface Deps {
  ai: AiClient;
  db: SightingDb;
  push: PushSender;
  salt: string;
  getUserId(req: Request): Promise<string | null>;
  fetchImages(urls: string[]): Promise<ImagePart[]>;
  now?: () => number;
}

export async function hashIp(ip: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function validImage(i: any): ImagePart | null {
  if (i == null) return null;
  if (typeof i.base64 !== 'string' || typeof i.mimeType !== 'string') return null;
  if (!i.base64 || i.base64.length > MAX_IMAGE_BASE64_CHARS || !/^image\//.test(i.mimeType)) return null;
  return { base64: i.base64, mimeType: i.mimeType };
}

const str = (x: unknown, max: number): string | null =>
  typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null;

/** Confianza 0..100 de que la foto sea la mascota; null si la IA falla. */
async function scoreAgainstPet(deps: Deps, pet: PetRow, image: ImagePart): Promise<number | null> {
  try {
    const petImages = await deps.fetchImages(pet.photos);
    if (petImages.length === 0) return null;
    const [sightingDesc, petDesc] = await Promise.all([
      deps.ai.describePet([image]),
      pet.ai_description ? Promise.resolve(pet.ai_description) : deps.ai.describePet(petImages),
    ]);
    const [scored] = await deps.ai.comparePets(
      { images: [image], description: sightingDesc },
      [{ id: pet.id, images: petImages, description: petDesc }],
    );
    return scored ? Math.max(0, Math.min(100, Math.round(scored.score))) : null;
  } catch (e) {
    console.error('report-sighting: IA no disponible', e);
    return null;
  }
}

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
  const petId = body?.pet_id;
  const { lat, lng } = body ?? {};
  if (typeof petId !== 'string' || !petId) return json({ error: 'pet_id_required' }, 400);
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    return json({ error: 'invalid_location' }, 400);
  }
  const now = (deps.now ?? Date.now)();
  let seenAt = new Date(now).toISOString();
  if (body.seen_at != null) {
    const t = new Date(body.seen_at).getTime();
    if (Number.isNaN(t) || t > now + 5 * 60_000) return json({ error: 'invalid_seen_at' }, 400);
    seenAt = new Date(t).toISOString();
  }
  if (body.note != null && (typeof body.note !== 'string' || body.note.length > MAX_NOTE)) {
    return json({ error: 'note_too_long' }, 400);
  }
  let image: ImagePart | null = null;
  if (body.image != null) {
    image = validImage(body.image);
    if (!image) return json({ error: 'invalid_image' }, 400);
  }

  let pet: PetRow | null;
  try {
    pet = await deps.db.getPet(petId);
  } catch {
    return json({ error: 'not_found' }, 404); // uuid inválido u otro error de lectura
  }
  if (!pet || pet.status !== 'lost') return json({ error: 'not_found' }, 404);

  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const ipHash = await hashIp(ip, deps.salt);
  const recent = await deps.db.countRecentByIp(ipHash, new Date(now - WINDOW_MS).toISOString());
  if (recent >= MAX_PER_WINDOW) return json({ error: 'rate_limited' }, 429);

  const reporterId = await deps.getUserId(req).catch(() => null);
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;

  let photoUrl: string | null = null;
  let confidence: number | null = null;
  if (image) {
    const [url, score] = await Promise.all([
      deps.db.uploadPhoto(image).catch((e) => { console.error('report-sighting: subida', e); return null; }),
      scoreAgainstPet(deps, pet, image),
    ]);
    photoUrl = url;
    confidence = score;
  }

  let id: string;
  try {
    id = await deps.db.insertSighting({
      pet_id: pet.id,
      reporter_id: reporterId,
      reporter_name: str(body.reporter_name, 80),
      reporter_phone: str(body.reporter_phone, 30),
      photo_url: photoUrl,
      lat, lng, note,
      seen_at: seenAt,
      ai_confidence: confidence,
      ip_hash: ipHash,
    });
  } catch (e) {
    console.error('report-sighting: insert', e);
    return json({ error: 'server_error' }, 500);
  }

  try {
    await notify(deps.db, deps.push, {
      userId: pet.owner_id,
      type: 'sighting',
      title: `Alguien vio a ${pet.name}`,
      body: note ?? 'Toca para ver dónde',
      petId: pet.id,
    });
  } catch (e) {
    console.error('report-sighting: notify', e);
  }
  return json({ id });
}
