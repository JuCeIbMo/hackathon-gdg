import type { AiDescription } from '@/types';

export type AiDraft = { photos: string[]; ai: AiDescription | null };

let draft: AiDraft | null = null;

/** Store en memoria: lo comparten ai-match ("Publicar como encontrada") y create-pet. */
export const aiDraft = {
  get: (): AiDraft | null => draft,
  set: (d: AiDraft): void => {
    draft = d;
  },
  clear: (): void => {
    draft = null;
  },
};
