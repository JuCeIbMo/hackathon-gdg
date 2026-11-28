import { feedFilterToParams } from './feed';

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
