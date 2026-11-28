/// <reference lib="deno.ns" />
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { PushSender } from './notify.ts';
import type { ImagePart } from './ai.ts';

/** Helpers para tests de funciones contra el stack local de Supabase (`supabase start`). */
let cached: { url: string; key: string } | null = null;

async function localConfig(): Promise<{ url: string; key: string }> {
  if (cached) return cached;
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (url && key) return (cached = { url, key });
  const out = await new Deno.Command('npx', { args: ['supabase', 'status', '-o', 'env'], stdout: 'piped', stderr: 'null' }).output();
  const text = new TextDecoder().decode(out.stdout);
  const get = (k: string) => text.match(new RegExp(`^${k}="?([^"\\n]+)"?`, 'm'))?.[1];
  const u = get('API_URL');
  const k = get('SERVICE_ROLE_KEY');
  if (!u || !k) throw new Error('No se pudo leer la configuración de Supabase local (¿está corriendo?)');
  return (cached = { url: u, key: k });
}

export async function testDb(): Promise<SupabaseClient> {
  const { url, key } = await localConfig();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function makeUser(db: SupabaseClient, extra: Record<string, unknown> = {}): Promise<string> {
  const email = `t-${crypto.randomUUID()}@test.dev`;
  const { data, error } = await db.auth.admin.createUser({ email, password: 'roquito123', email_confirm: true, user_metadata: { name: 'Test' } });
  if (error) throw error;
  if (Object.keys(extra).length) {
    const { error: e2 } = await db.from('profiles').update(extra).eq('id', data.user.id);
    if (e2) throw e2;
  }
  return data.user.id;
}

export async function makePet(db: SupabaseClient, owner: string, over: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await db.from('pets').insert({
    owner_id: owner, name: 'Roquito', species: 'dog', status: 'lost', description: 'perro café',
    location_text: 'Centro', contact_phone: '70012345', photos: ['https://fotos.test/uno.jpg'], ...over,
  }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function cleanup(db: SupabaseClient, users: string[]) {
  for (const u of users) await db.auth.admin.deleteUser(u); // cascada a perfiles, pets, matches, notificaciones
}

export const noPush: PushSender = { send: () => Promise.resolve({ statusCode: 201 }) };

/** Misma "foto" => mismos bytes => misma descripción en el mock. */
export const fakeFetchImages = (urls: string[]): Promise<ImagePart[]> =>
  Promise.resolve(urls.map((u) => ({ mimeType: 'image/jpeg', base64: btoa(u) })));
