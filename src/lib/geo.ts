import type { LatLng } from '@/types';

const EARTH_RADIUS_KM = 6371;

export function distanceKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  // Redondeo a 100 m; mínimo 100 m.
  const meters = Math.max(100, Math.round(km * 10) * 100);
  if (meters < 1000) return `${meters} m`;
  const oneDecimal = Math.max(1, Math.round(km * 10) / 10);
  return `${oneDecimal.toFixed(1).replace('.', ',')} km`;
}

export function sortByDistance<T extends { lat: number | null; lng: number | null }>(
  items: T[],
  origin: LatLng,
): T[] {
  const withCoords: T[] = [];
  const withoutCoords: T[] = [];
  for (const item of items) {
    if (item.lat === null || item.lng === null) withoutCoords.push(item);
    else withCoords.push(item);
  }
  const dist = (item: T) => distanceKm(origin, { lat: item.lat as number, lng: item.lng as number });
  return [...withCoords.sort((x, y) => dist(x) - dist(y)), ...withoutCoords];
}
