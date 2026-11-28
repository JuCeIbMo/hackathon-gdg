import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '@/api/supabase';
import { AI_PHOTO_MAX_SIDE, AI_PHOTO_QUALITY, PHOTO_MAX_SIDE, PHOTO_QUALITY } from './constants';

/** Dimensiones destino, o null si la imagen ya cabe en maxSide. */
export function computeResize(
  w: number,
  h: number,
  maxSide: number = PHOTO_MAX_SIDE,
): { width: number; height: number } | null {
  if (Math.max(w, h) <= maxSide) return null;
  const scale = maxSide / Math.max(w, h);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

function uuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Comprime (lado mayor <= PHOTO_MAX_SIDE, JPEG) y sube a pet-photos/{userId}/{uuid}.jpg. Devuelve la URL pública. */
export async function uploadPetPhoto(uri: string, userId: string): Promise<string> {
  const base = await ImageManipulator.manipulate(uri).renderAsync();
  const target = computeResize(base.width, base.height);
  const ref = target ? await ImageManipulator.manipulate(uri).resize(target).renderAsync() : base;
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: PHOTO_QUALITY });
  const blob = await (await fetch(saved.uri)).blob();
  const path = `${userId}/${uuid()}.jpg`;
  const { error } = await supabase.storage.from('pet-photos').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return supabase.storage.from('pet-photos').getPublicUrl(path).data.publicUrl;
}

/** Sube solo las fotos nuevas (locales); las que ya son URL http(s) se conservan. */
export async function uploadNewPhotos(uris: string[], userId: string): Promise<string[]> {
  return Promise.all(uris.map((u) => (/^https?:\/\//.test(u) ? u : uploadPetPhoto(u, userId))));
}

/** Comprime una foto (lado mayor <= AI_PHOTO_MAX_SIDE, JPEG) y la devuelve en base64 sin prefijo data:. */
export async function photoToAiImage(uri: string): Promise<{ base64: string; mimeType: string }> {
  const base = await ImageManipulator.manipulate(uri).renderAsync();
  const target = computeResize(base.width, base.height, AI_PHOTO_MAX_SIDE);
  const ref = target ? await ImageManipulator.manipulate(uri).resize(target).renderAsync() : base;
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: AI_PHOTO_QUALITY, base64: true });
  if (!saved.base64) throw new Error('No se pudo codificar la foto');
  return { base64: saved.base64, mimeType: 'image/jpeg' };
}
