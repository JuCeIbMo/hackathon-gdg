import { supabase } from './supabase';
import { feedFilterToParams, type FeedFilter } from '@/lib/feed';
import { sortByDistance } from '@/lib/geo';
import { getOriginOrTarija } from '@/lib/location';
import type { PetCard, ResolutionType } from '@/types';

export async function listPetCards(f: FeedFilter): Promise<PetCard[]> {
  const { statuses, search } = feedFilterToParams(f);
  let q = supabase.from('pet_cards').select('*').in('status', statuses);
  if (search) {
    // Quita caracteres que rompen la sintaxis del filtro .or()
    const s = search.replace(/[%,()*\\]/g, ' ').trim();
    if (s) q = q.or(`name.ilike.%${s}%,location_text.ilike.%${s}%`);
  }
  const { data, error } = await q.order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as PetCard[];
  if (f.sort === 'nearby') return sortByDistance(rows, await getOriginOrTarija());
  return rows;
}

export async function getPetCard(id: string): Promise<PetCard | null> {
  const { data, error } = await supabase.from('pet_cards').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as PetCard | null) ?? null;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error ?? new Error('Sin sesión');
  return data.user.id;
}

export async function listMyPets(): Promise<PetCard[]> {
  const uid = await currentUserId();
  const { data, error } = await supabase
    .from('pet_cards')
    .select('*')
    .eq('owner_id', uid)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PetCard[];
}

export async function deletePet(id: string): Promise<void> {
  const { error } = await supabase.from('pets').delete().eq('id', id);
  if (error) throw error;
}

export async function resolvePet(id: string, resolution: ResolutionType): Promise<void> {
  const { error } = await supabase
    .from('pets')
    .update({ status: 'resolved', resolved_at: new Date().toISOString(), resolution_type: resolution })
    .eq('id', id);
  if (error) throw error;
}
