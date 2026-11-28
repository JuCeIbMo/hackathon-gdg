import type { PetStatus } from '@/types';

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
