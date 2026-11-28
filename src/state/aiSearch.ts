import type { SearchResponse } from '@/api/ai';

export type AiSearchState = { uri: string; image: { base64: string; mimeType: string }; response: SearchResponse };

let last: AiSearchState | null = null;

/** Recuerda la última búsqueda para no perderla si hay que iniciar sesión a mitad del flujo. */
export const aiSearch = {
  get: (): AiSearchState | null => last,
  set: (s: AiSearchState): void => {
    last = s;
  },
  clear: (): void => {
    last = null;
  },
};
