import type { LatLng, PetCard, PetStatus } from '@/types';
import { distanceKm } from './geo';

export type FeedFilter = {
  status: 'all' | PetStatus;
  search: string;
  sort: 'recent' | 'nearby';
};

export function feedFilterToParams(f: FeedFilter): { statuses: PetStatus[]; search: string | null } {
  const statuses: PetStatus[] = f.status === 'all' ? ['adoption', 'lost', 'found'] : [f.status];
  const search = f.search.trim();
  return { statuses, search: search.length > 0 ? search : null };
}

export type FeedExtraFilters = {
  species: 'all' | 'dog' | 'cat' | 'other';
  size: 'all' | 'small' | 'medium' | 'large';
  maxKm: number | null;
  since: 'any' | '24h' | '7d';
};

export const NO_EXTRA_FILTERS: FeedExtraFilters = { species: 'all', size: 'all', maxKm: null, since: 'any' };

export function countActiveFilters(f: FeedExtraFilters): number {
  return (f.species !== 'all' ? 1 : 0) + (f.size !== 'all' ? 1 : 0) + (f.maxKm !== null ? 1 : 0) + (f.since !== 'any' ? 1 : 0);
}

const HOURS = { '24h': 24, '7d': 24 * 7 } as const;

export function applyFeedFilters(pets: PetCard[], f: FeedExtraFilters, origin: LatLng, now: Date = new Date()): PetCard[] {
  return pets.filter((p) => {
    if (f.species !== 'all' && p.species !== f.species) return false;
    if (f.size !== 'all' && p.size !== f.size) return false;
    if (f.maxKm !== null) {
      if (p.lat === null || p.lng === null) return false;
      if (distanceKm(origin, { lat: p.lat, lng: p.lng }) > f.maxKm) return false;
    }
    if (f.since !== 'any') {
      const age = now.getTime() - new Date(p.created_at).getTime();
      if (age > HOURS[f.since] * 3_600_000) return false;
    }
    return true;
  });
}
