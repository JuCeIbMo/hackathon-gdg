/// <reference lib="deno.ns" />
import { createCachedAiClient } from '../_shared/ai_cache.ts';
import { serviceClient } from '../_shared/clients.ts';
import { fetchImageParts } from '../_shared/images.ts';
import { createPushSender, supabaseNotifyDb } from '../_shared/notify.ts';
import { handle, type SightingDb } from './handler.ts';

const env = (k: string) => Deno.env.get(k);
const ai = createCachedAiClient(env, serviceClient());
const admin = serviceClient();
const pushPromise = createPushSender(env);

const db: SightingDb = {
  ...supabaseNotifyDb(admin),
  async getPet(id) {
    const { data, error } = await admin.from('pets').select('id, owner_id, name, status, photos, ai_description').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async countRecentByIp(ipHash, sinceIso) {
    const { count, error } = await admin.from('sightings').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', sinceIso);
    if (error) throw error;
    return count ?? 0;
  },
  async uploadPhoto(img) {
    const bin = Uint8Array.from(atob(img.base64), (c) => c.charCodeAt(0));
    const path = `sightings/${crypto.randomUUID()}.jpg`;
    const { error } = await admin.storage.from('pet-photos').upload(path, bin, { contentType: img.mimeType });
    if (error) throw error;
    return admin.storage.from('pet-photos').getPublicUrl(path).data.publicUrl;
  },
  async insertSighting(row) {
    const { data, error } = await admin.from('sightings').insert(row).select('id').single();
    if (error) throw error;
    return data.id as string;
  },
};

Deno.serve(async (req) =>
  handle(req, {
    ai,
    db,
    push: await pushPromise,
    salt: env('SIGHTING_SALT') ?? 'roquito',
    fetchImages: fetchImageParts,
    async getUserId(r) {
      const token = r.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
      if (!token) return null;
      const { data } = await admin.auth.getUser(token); // el anon key no es un JWT de usuario: devuelve null
      return data.user?.id ?? null;
    },
  })
);
