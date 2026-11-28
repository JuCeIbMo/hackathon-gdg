import { supabase } from './supabase';
import { feedFilterToParams, type FeedFilter } from '@/lib/feed';
import { sortByDistance } from '@/lib/geo';
import { getOriginOrTarija } from '@/lib/location';
import type { AiDescription, Pet, PetCard, ResolutionType } from '@/types';
import type { PetFormValues } from '@/lib/petForm';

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

function toRow(v: PetFormValues, photos: string[]) {
  const nul = (s?: string) => (s && s.trim() ? s.trim() : null);
  return {
    name: v.name.trim(),
    species: v.species,
    status: v.status,
    description: v.description.trim(),
    location_text: v.location_text.trim(),
    contact_phone: v.contact_phone.trim(),
    breed: nul(v.breed),
    age: nul(v.age),
    gender: v.gender ?? null,
    size: v.size ?? null,
    lat: v.lat ?? null,
    lng: v.lng ?? null,
    contact_phone2: nul(v.contact_phone2),
    contact_email: nul(v.contact_email),
    instagram: nul(v.instagram),
    facebook: nul(v.facebook),
    photos,
  };
}

export async function createPet(v: PetFormValues, photos: string[], aiDescription?: AiDescription | null): Promise<Pet> {
  const uid = await currentUserId();
  const { data, error } = await supabase
    .from('pets')
    .insert({
      ...toRow(v, photos),
      owner_id: uid,
      ai_description: aiDescription ?? null,
      lost_at: v.status === 'lost' ? new Date().toISOString() : null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Pet;
}

export async function updatePet(id: string, v: PetFormValues, photos: string[]): Promise<Pet> {
  const { data, error } = await supabase.from('pets').update(toRow(v, photos)).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Pet;
}
