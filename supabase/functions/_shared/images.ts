import type { ImagePart } from './ai.ts';

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

/** Descarga imágenes por URL y las convierte a ImagePart. Ignora las que fallan. */
export async function fetchImageParts(urls: string[], max = 2): Promise<ImagePart[]> {
  const parts = await Promise.all(
    urls.slice(0, max).map(async (u): Promise<ImagePart | null> => {
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) return null;
        const mimeType = r.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
        return { mimeType, base64: toBase64(new Uint8Array(await r.arrayBuffer())) };
      } catch {
        return null;
      }
    }),
  );
  return parts.filter((p): p is ImagePart => p !== null);
}
