import { theme } from '@/theme';
import type { PetCard } from '@/types';

export type Pin = {
  id: string;
  kind: 'lost' | 'found' | 'adoption' | 'sighting';
  lat: number;
  lng: number;
  petId: string;
  title: string;
  photo: string | null;
  isNew?: boolean;
  /** Texto dentro del marcador (p. ej. número en el rastro). */
  label?: string;
};

/** Forma mínima de un avistamiento (el tipo completo lo define T14). */
export type SightingPinInput = { id: string; pet_id: string; lat: number; lng: number; seen_at: string };

export const PIN_COLOR: Record<Pin['kind'], string> = {
  lost: theme.colors.lost,
  found: theme.colors.found,
  adoption: theme.colors.adoption,
  sighting: theme.colors.sighting,
};

export function petsToPins(pets: PetCard[], sightings: SightingPinInput[]): Pin[] {
  const pins: Pin[] = [];
  const lostById = new Map<string, PetCard>();
  for (const p of pets) {
    if (p.status === 'resolved') continue;
    if (p.status === 'lost') lostById.set(p.id, p);
    if (p.lat == null || p.lng == null) continue;
    pins.push({ id: p.id, kind: p.status, lat: p.lat, lng: p.lng, petId: p.id, title: p.name, photo: p.cover_url });
  }
  for (const s of sightings) {
    const pet = lostById.get(s.pet_id);
    if (!pet || s.lat == null || s.lng == null) continue;
    pins.push({
      id: `sighting-${s.id}`, kind: 'sighting', lat: s.lat, lng: s.lng,
      petId: pet.id, title: `Avistamiento de ${pet.name}`, photo: pet.cover_url,
    });
  }
  return pins;
}
