import { matchContactPhone } from './matches';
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
