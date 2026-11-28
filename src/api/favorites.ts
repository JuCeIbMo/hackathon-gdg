import { supabase } from './supabase';
import type { PetCard } from '@/types';

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error ?? new Error('Sin sesión');
  return data.user.id;
}

export async function isFavorite(petId: string): Promise<boolean> {
  const uid = await currentUserId();
  const { data, error } = await supabase
    .from('favorites')
    .select('pet_id')
    .eq('user_id', uid)
    .eq('pet_id', petId)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** Alterna el favorito y devuelve el estado nuevo. */
export async function toggleFavorite(petId: string): Promise<boolean> {
  const uid = await currentUserId();
  if (await isFavorite(petId)) {
    const { error } = await supabase.from('favorites').delete().eq('user_id', uid).eq('pet_id', petId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('favorites').insert({ user_id: uid, pet_id: petId });
  if (error) throw error;
  return true;
}

export async function listFavorites(): Promise<PetCard[]> {
  const uid = await currentUserId();
  const { data: favs, error } = await supabase
    .from('favorites')
    .select('pet_id, created_at')
    .eq('user_id', uid)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const ids = (favs ?? []).map((f: { pet_id: string }) => f.pet_id);
  if (ids.length === 0) return [];
  const { data: pets, error: e2 } = await supabase.from('pet_cards').select('*').in('id', ids);
  if (e2) throw e2;
  const byId = new Map((pets as PetCard[]).map((p) => [p.id, p]));
  return ids.map((id: string) => byId.get(id)).filter((p): p is PetCard => !!p);
}
