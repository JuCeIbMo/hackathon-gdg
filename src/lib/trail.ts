import type { Sighting } from '@/types';

export type TrailPoint = { order: number; lat: number; lng: number; seen_at: string };

/** Ordena por seen_at ascendente y numera desde 1. */
export function buildTrail(sightings: Pick<Sighting, 'lat' | 'lng' | 'seen_at'>[]): TrailPoint[] {
  return [...sightings]
    .sort((a, b) => new Date(a.seen_at).getTime() - new Date(b.seen_at).getTime())
    .map((s, i) => ({ order: i + 1, lat: s.lat, lng: s.lng, seen_at: s.seen_at }));
}

export type ConfidenceLabel = 'Coincidencia alta' | 'Coincidencia media' | 'Coincidencia baja';

export function confidenceLabel(score: number | null): ConfidenceLabel | null {
  if (score == null) return null;
  if (score >= 70) return 'Coincidencia alta';
  if (score >= 40) return 'Coincidencia media';
  return 'Coincidencia baja';
}
