import { buildTrail, confidenceLabel } from './trail';

describe('buildTrail', () => {
  it('numera por seen_at ascendente', () => {
    const t = buildTrail([
      { lat: 3, lng: 3, seen_at: '2026-11-28T12:00:00Z' },
      { lat: 1, lng: 1, seen_at: '2026-11-28T08:00:00Z' },
      { lat: 2, lng: 2, seen_at: '2026-11-28T10:00:00Z' },
    ]);
    expect(t.map((p) => [p.order, p.lat])).toEqual([[1, 1], [2, 2], [3, 3]]);
  });
  it('vacío', () => expect(buildTrail([])).toEqual([]));
});

describe('confidenceLabel', () => {
  it('cortes en 70 y 40', () => {
    expect(confidenceLabel(75)).toBe('Coincidencia alta');
    expect(confidenceLabel(70)).toBe('Coincidencia alta');
    expect(confidenceLabel(50)).toBe('Coincidencia media');
    expect(confidenceLabel(40)).toBe('Coincidencia media');
    expect(confidenceLabel(39)).toBe('Coincidencia baja');
    expect(confidenceLabel(null)).toBeNull();
  });
});
