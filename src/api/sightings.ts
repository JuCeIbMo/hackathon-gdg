import { supabase } from './supabase';
import type { AiImage } from './ai';
import type { Sighting } from '@/types';

export type ReportSightingInput = {
  pet_id: string;
  lat: number;
  lng: number;
  seen_at?: string;
  note?: string;
  reporter_name?: string;
  reporter_phone?: string;
  image?: AiImage;
};

const COLS = 'id, pet_id, reporter_id, reporter_name, photo_url, lat, lng, note, seen_at, ai_confidence, created_at';

/** Llama a la Edge Function report-sighting (JWT opcional). Devuelve el id del avistamiento. */
export async function reportSighting(p: ReportSightingInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('report-sighting', { body: p });
  if (error) {
    const status = (error as { context?: Response }).context?.status;
    if (status === 429) throw new Error('Reportaste muchos avistamientos seguidos. Espera unos minutos.');
    if (status === 404) throw new Error('Esta mascota ya no está en búsqueda.');
    throw new Error('No pudimos enviar tu aviso. Intenta de nuevo.');
  }
  if (!data?.id) throw new Error('Respuesta inválida');
  return data.id as string;
}

export async function listSightings(petId: string): Promise<Sighting[]> {
  const { data, error } = await supabase.from('sightings').select(COLS).eq('pet_id', petId).order('seen_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Sighting[];
}

/** Avistamientos recientes de todas las mascotas (para el mapa). */
export async function listRecentSightings(days = 14): Promise<Sighting[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase.from('sightings').select(COLS).gte('seen_at', since).order('seen_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []) as Sighting[];
}

/** Teléfono del reportante; solo lo devuelve al dueño de la mascota (null en otro caso). */
export async function getSightingContact(sightingId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('sighting_contact', { sighting_id: sightingId });
  if (error) throw error;
  return (data as string | null) ?? null;
}
