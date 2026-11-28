import { supabase } from './supabase';
import type { AiDescription, SearchResult } from '@/types';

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

export type SearchResponse = { description: AiDescription; results: SearchResult[] };

/** "Buscar con IA": compara una foto contra las mascotas perdidas. No exige login. */
export async function searchMatches(image: AiImage): Promise<SearchResponse> {
  const { data, error } = await supabase.functions.invoke('ai-match', { body: { image } });
  if (error) throw error;
  if (!data || !Array.isArray(data.results)) throw new Error('Respuesta de IA inválida');
  return data as SearchResponse;
}

export type ReportFoundInput = {
  lost_pet_id: string;
  score: number;
  reasons: string[];
  image: AiImage;
  lat?: number;
  lng?: number;
};

/** Avisa al dueño que alguien encontró su mascota. Devuelve el id del match. */
export async function reportFound(p: ReportFoundInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('report-found', { body: p });
  if (error) throw error;
  if (!data?.match_id) throw new Error('No se pudo avisar al dueño');
  return data.match_id as string;
}
