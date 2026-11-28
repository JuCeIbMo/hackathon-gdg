import { applyFeedFilters, countActiveFilters, NO_EXTRA_FILTERS, feedFilterToParams } from './feed';
import type { PetCard } from '@/types';

describe('feedFilterToParams', () => {
  it('"Todos" deja fuera las resueltas y ignora búsqueda en blanco', () => {
    expect(feedFilterToParams({ status: 'all', search: '  ', sort: 'recent' })).toEqual({
      statuses: ['adoption', 'lost', 'found'],
      search: null,
    });
  });
  it('filtra por un estado y conserva la búsqueda', () => {
    expect(feedFilterToParams({ status: 'resolved', search: 'San Roque', sort: 'recent' })).toEqual({
      statuses: ['resolved'],
      search: 'San Roque',
    });
  });
});

describe('applyFeedFilters', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  const origin = { lat: -21.5355, lng: -64.7296 };
  const mk = (o: Partial<PetCard>) => ({
    id: 'x', species: 'dog', size: 'small', lat: -21.5355, lng: -64.7296,
    created_at: '2026-06-10T11:00:00Z', ...o,
  }) as PetCard;
  const dog = mk({ id: 'dog' });
  const cat = mk({ id: 'cat', species: 'cat', size: 'large' });
  const far = mk({ id: 'far', lat: -21.6, lng: -64.7296 });
  const noGeo = mk({ id: 'nogeo', lat: null, lng: null });
  const old = mk({ id: 'old', created_at: '2026-06-01T12:00:00Z' });
  const ids = (l: PetCard[]) => l.map((p) => p.id);

  it('sin filtros devuelve todo', () => {
    expect(applyFeedFilters([dog, cat, noGeo], NO_EXTRA_FILTERS, origin, now)).toHaveLength(3);
  });
  it('filtra por especie y tamaño', () => {
    expect(ids(applyFeedFilters([dog, cat], { ...NO_EXTRA_FILTERS, species: 'cat' }, origin, now))).toEqual(['cat']);
    expect(ids(applyFeedFilters([dog, cat], { ...NO_EXTRA_FILTERS, size: 'small' }, origin, now))).toEqual(['dog']);
  });
  it('filtra por distancia y excluye las que no tienen coordenadas', () => {
    const r = applyFeedFilters([dog, far, noGeo], { ...NO_EXTRA_FILTERS, maxKm: 3 }, origin, now);
    expect(ids(r)).toEqual(['dog']);
  });
  it('filtra por fecha de publicación', () => {
    expect(ids(applyFeedFilters([dog, old], { ...NO_EXTRA_FILTERS, since: '24h' }, origin, now))).toEqual(['dog']);
    expect(ids(applyFeedFilters([dog, old], { ...NO_EXTRA_FILTERS, since: '7d' }, origin, now))).toEqual(['dog']);
  });
  it('cuenta filtros activos', () => {
    expect(countActiveFilters({ species: 'dog', size: 'all', maxKm: 1, since: 'any' })).toBe(2);
  });
});
