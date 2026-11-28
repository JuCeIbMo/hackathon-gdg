// Copia de formatDistance (src/lib/geo.ts). Mantener en sincronía.
export function formatDistance(km: number): string {
  // Redondeo a 100 m; mínimo 100 m.
  const meters = Math.max(100, Math.round(km * 10) * 100);
  if (meters < 1000) return `${meters} m`;
  const oneDecimal = Math.max(1, Math.round(km * 10) / 10);
  return `${oneDecimal.toFixed(1).replace('.', ',')} km`;
}
