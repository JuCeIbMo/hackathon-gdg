import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { createAiClient, type AiClient, type ImagePart } from './ai.ts';
import type { AiDescription } from './types.ts';

export async function imageSha256(base64: string): Promise<string> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Cachea describePet por SHA-256 de la primera imagen. Los errores de caché nunca rompen la llamada. */
export function withCache(ai: AiClient, db: SupabaseClient): AiClient {
  return {
    ...ai,
    async describePet(images: ImagePart[]): Promise<AiDescription> {
      let sha: string | null = null;
      try {
        if (images[0]) sha = await imageSha256(images[0].base64);
        if (sha) {
          const { data } = await db.from('ai_cache').select('description').eq('image_sha256', sha).maybeSingle();
          if (data?.description) {
            console.log(`ai_cache: acierto ${sha.slice(0, 8)}`);
            return data.description as AiDescription;
          }
        }
      } catch (e) {
        console.warn('ai_cache: lectura falló', e);
      }
      const d = await ai.describePet(images);
      if (sha) {
        try {
          await db.from('ai_cache').upsert({ image_sha256: sha, description: d });
        } catch (e) {
          console.warn('ai_cache: escritura falló', e);
        }
      }
      return d;
    },
  };
}

/** Cliente de IA para producción: Gemini con caché; en modo mock no se cachea (evita contaminar la caché real). */
export function createCachedAiClient(env: (k: string) => string | undefined, db: SupabaseClient): AiClient {
  const ai = createAiClient(env);
  return env('AI_MOCK') === '1' ? ai : withCache(ai, db);
}
