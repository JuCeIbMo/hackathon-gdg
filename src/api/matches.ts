import { supabase } from './supabase';
import type { Match, MatchView, PetCard } from '@/types';

async function card(id: string): Promise<PetCard | null> {
  const { data, error } = await supabase.from('pet_cards').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as PetCard | null) ?? null;
}

/** Match con ambas publicaciones. RLS: solo lo ven el dueño de la perdida, el de la encontrada o quien reportó. */
export async function getMatch(id: string): Promise<MatchView> {
  const { data, error } = await supabase.from('matches').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Coincidencia no encontrada');
  const m = data as Match;
  const [lost, found] = await Promise.all([card(m.lost_pet_id), m.found_pet_id ? card(m.found_pet_id) : null]);
  if (!lost) throw new Error('Publicación no encontrada');
  return { ...m, lost, found };
}

async function setStatus(id: string, status: 'confirmed' | 'dismissed'): Promise<void> {
  const { data, error } = await supabase.from('matches').update({ status }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('No tienes permiso para cambiar esta coincidencia');
}

export const confirmMatch = (id: string) => setStatus(id, 'confirmed');
export const dismissMatch = (id: string) => setStatus(id, 'dismissed');

/** Teléfono de la otra parte: el dueño ve el de quien encontró; quien encontró ve el del dueño. */
export function matchContactPhone(v: MatchView, viewerId: string): string | null {
  if (viewerId === v.lost.owner_id) return v.found?.contact_phone ?? v.finder_phone ?? null;
  return v.lost.contact_phone ?? null;
}
