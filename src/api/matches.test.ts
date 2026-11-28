import { listMatchesForPet, matchContactPhone } from './matches';
import { supabase } from './supabase';
import type { Match } from '@/types';

jest.mock('./supabase', () => ({ supabase: { from: jest.fn() } }));

// Builder encadenable y "thenable" que resuelve con `result`.
function chain(result: { data: unknown; error: unknown }) {
  const b: any = {};
  for (const k of ['select', 'eq', 'neq', 'order', 'in']) b[k] = jest.fn(() => b);
  b.then = (res: any, rej: any) => Promise.resolve(result).then(res, rej);
  return b;
}
import type { MatchView, PetCard } from '@/types';

const pet = (over: Partial<PetCard>): PetCard => ({ owner_id: 'o', contact_phone: '70000000', ...over }) as PetCard;
const base = { finder_id: 'f', finder_phone: '71111111', found: null } as unknown as Partial<MatchView>;
const view = (over: Partial<MatchView> = {}): MatchView =>
  ({ ...base, lost: pet({ owner_id: 'dueña', contact_phone: '72222222' }), ...over }) as MatchView;

describe('matchContactPhone', () => {
  it('el dueño ve el teléfono de quien encontró', () => {
    expect(matchContactPhone(view(), 'dueña')).toBe('71111111');
  });
  it('el dueño ve el de la publicación encontrada si existe', () => {
    expect(matchContactPhone(view({ found: pet({ contact_phone: '73333333' }) }), 'dueña')).toBe('73333333');
  });
  it('quien encontró ve el teléfono del dueño', () => {
    expect(matchContactPhone(view(), 'f')).toBe('72222222');
  });
  it('sin teléfono del que encontró devuelve null', () => {
    expect(matchContactPhone(view({ finder_phone: null }), 'dueña')).toBeNull();
  });
});

describe('listMatchesForPet', () => {
  const from = supabase.from as jest.Mock;
  beforeEach(() => from.mockReset());

  it('filtra descartadas, ordena por score y resuelve la foto', async () => {
    const m = [
      { id: 'm1', found_pet_id: 'f1', finder_photo_url: null, score: 90 },
      { id: 'm2', found_pet_id: null, finder_photo_url: 'http://x/y.jpg', score: 60 },
    ] as unknown as Match[];
    const matches = chain({ data: m, error: null });
    const cards = chain({ data: [{ id: 'f1', photos: ['http://x/f1.jpg'] }], error: null });
    from.mockReturnValueOnce(matches).mockReturnValueOnce(cards);
    const out = await listMatchesForPet('p1');
    expect(matches.eq).toHaveBeenCalledWith('lost_pet_id', 'p1');
    expect(matches.neq).toHaveBeenCalledWith('status', 'dismissed');
    expect(matches.order).toHaveBeenCalledWith('score', { ascending: false });
    expect(out.map((r) => r.photo)).toEqual(['http://x/f1.jpg', 'http://x/y.jpg']);
  });

  it('propaga errores', async () => {
    from.mockReturnValueOnce(chain({ data: null, error: new Error('boom') }));
    await expect(listMatchesForPet('p1')).rejects.toThrow('boom');
  });
});
