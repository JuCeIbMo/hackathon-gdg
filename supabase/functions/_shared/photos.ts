/// <reference lib="deno.ns" />
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { ImagePart } from './ai.ts';
import { fetchImageParts } from './images.ts';

const PUBLIC_PREFIX = '/storage/v1/object/public/pet-photos/';

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Obtiene las imágenes de una publicación. Las que viven en nuestro bucket se descargan con el
 * cliente de servicio (la URL pública local 127.0.0.1 no es alcanzable desde el runtime de funciones);
 * el resto se baja por HTTP.
 */
export async function loadPhotos(db: SupabaseClient, urls: string[], max = 2): Promise<ImagePart[]> {
  const parts = await Promise.all(urls.slice(0, max).map(async (u): Promise<ImagePart | null> => {
    const i = u.indexOf(PUBLIC_PREFIX);
    if (i >= 0) {
      const path = decodeURIComponent(u.slice(i + PUBLIC_PREFIX.length).split('?')[0]);
      try {
        const { data, error } = await db.storage.from('pet-photos').download(path);
        if (!error && data) {
          return { mimeType: data.type || 'image/jpeg', base64: toBase64(new Uint8Array(await data.arrayBuffer())) };
        }
      } catch (e) {
        console.error('loadPhotos: storage', e);
      }
    }
    return (await fetchImageParts([u], 1))[0] ?? null;
  }));
  return parts.filter((p): p is ImagePart => p !== null);
}
