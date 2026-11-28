import type { AiDescription } from '@/types';
import type { PetFormValues } from './petForm';

type Key = keyof PetFormValues;

/**
 * Aplica el descriptor de IA al formulario sin pisar lo que el usuario ya tocó.
 * Devuelve valores nuevos (no muta) y las claves que realmente vinieron de la IA.
 */
export function applyAiSuggestions(
  values: Partial<PetFormValues>,
  ai: AiDescription,
  touched: Set<Key>,
): { values: Partial<PetFormValues>; suggested: Set<Key> } {
  const out: Partial<PetFormValues> = { ...values };
  const suggested = new Set<Key>();

  const put = <K extends Key>(key: K, value: PetFormValues[K] | undefined | null) => {
    if (touched.has(key)) return;
    if (value === undefined || value === null || value === '') return;
    out[key] = value;
    suggested.add(key);
  };

  if (ai.species !== 'other') {
    put('species', ai.species);
    put('breed', ai.breed_guess?.trim());
    put('size', ai.size);
    put('age', ai.estimated_age?.trim());
  }
  put('description', ai.suggested_description?.trim());

  return { values: out, suggested };
}
