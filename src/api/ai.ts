import { supabase } from './supabase';
import type { AiDescription } from '@/types';

export type AiImage = { base64: string; mimeType: string };

/** Llama a la Edge Function ai-describe-pet. Lanza si la IA no está disponible. */
export async function describePet(images: AiImage[]): Promise<AiDescription> {
  const { data, error } = await supabase.functions.invoke('ai-describe-pet', { body: { images } });
  if (error) throw error;
  if (!data || typeof data !== 'object' || !('species' in data)) throw new Error('Respuesta de IA inválida');
  return data as AiDescription;
}

/** Dispara el matching de una publicación. Fire-and-forget: nunca lanza ni bloquea la UI. */
export function processPet(petId: string): Promise<void> {
  return supabase.functions
    .invoke('process-pet', { body: { pet_id: petId } })
    .then(({ error }) => {
      if (error) console.warn('process-pet falló', error);
    })
    .catch((e) => console.warn('process-pet falló', e));
}
