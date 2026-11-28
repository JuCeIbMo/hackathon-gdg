import { distanceKm, formatDistance, sortByDistance } from './geo';
import { TARIJA_CENTER } from './constants';

test('formatDistance en metros redondeado a 100 m con mínimo 100 m', () => {
  expect(formatDistance(0.83)).toBe('800 m');
  expect(formatDistance(0.04)).toBe('100 m');
});

test('formatDistance en km con una decimal y coma', () => {
  expect(formatDistance(2.34)).toBe('2,3 km');
});

test('formatDistance no muestra 1000 m al redondear 0.95 km', () => {
  expect(formatDistance(0.95)).toBe('1,0 km');
});

test('distanceKm es 0 para el mismo punto y positivo entre puntos distintos', () => {
  expect(distanceKm(TARIJA_CENTER, TARIJA_CENTER)).toBeCloseTo(0, 6);
  // 0.01° de latitud ≈ 1.11 km
  const d = distanceKm(TARIJA_CENTER, { lat: -21.5455, lng: -64.7296 });
  expect(d).toBeGreaterThan(1.1);
  expect(d).toBeLessThan(1.12);
});

test('sortByDistance ordena por cercanía y deja los nulos al final en orden original', () => {
  expect(
    sortByDistance(
      [
        { id: 'a', lat: null, lng: null },
        { id: 'b', lat: -21.54, lng: -64.73 },
        { id: 'c', lat: -21.6, lng: -64.73 },
      ],
      TARIJA_CENTER,
    ).map((x) => x.id),
  ).toEqual(['b', 'c', 'a']);
});
