import { supabase } from './supabase';
import type { Profile } from '@/types';

export async function getMyProfile(): Promise<Profile> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('Sin sesión');
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function updateMyProfile(
  patch: Partial<Pick<Profile, 'name' | 'phone' | 'city' | 'home_lat' | 'home_lng' | 'alerts_enabled' | 'alert_radius_km'>>,
): Promise<Profile> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('Sin sesión');
  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userData.user.id)
    .select('*')
    .single();
  if (error) throw error;
  return data as Profile;
}

/** Pide verificación de la cuenta (none/rejected -> pending). */
export async function requestVerification(): Promise<void> {
  const { error } = await supabase.rpc('request_verification');
  if (error) throw error;
}
