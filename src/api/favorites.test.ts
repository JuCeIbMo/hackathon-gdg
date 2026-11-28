import { toggleFavorite } from './favorites';
import { supabase } from './supabase';

jest.mock('./supabase', () => ({ supabase: { auth: { getUser: jest.fn() }, from: jest.fn() } }));

const insert = jest.fn();
const deleteEqPet = jest.fn();
let existing: { pet_id: string } | null = null;

function chain() {
  const c: any = {};
  c.select = jest.fn(() => c);
  c.eq = jest.fn(() => c);
  c.maybeSingle = jest.fn(async () => ({ data: existing, error: null }));
  c.insert = insert;
  c.delete = jest.fn(() => ({ eq: jest.fn(() => ({ eq: deleteEqPet })) }));
  return c;
}

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  deleteEqPet.mockReset().mockResolvedValue({ error: null });
  (supabase.auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  (supabase.from as jest.Mock).mockImplementation(() => chain());
});

describe('toggleFavorite', () => {
  it('inserta y devuelve true si no existe', async () => {
    existing = null;
    await expect(toggleFavorite('p1')).resolves.toBe(true);
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1', pet_id: 'p1' });
    expect(deleteEqPet).not.toHaveBeenCalled();
  });
  it('borra y devuelve false si existe', async () => {
    existing = { pet_id: 'p1' };
    await expect(toggleFavorite('p1')).resolves.toBe(false);
    expect(deleteEqPet).toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});
