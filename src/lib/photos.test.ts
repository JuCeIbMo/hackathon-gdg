import { computeResize } from './photos';

jest.mock('@/api/supabase', () => ({ supabase: {} }));

describe('computeResize', () => {
  it('achica horizontal a 1280 de lado mayor', () => {
    expect(computeResize(4000, 3000)).toEqual({ width: 1280, height: 960 });
  });
  it('achica vertical a 1280 de lado mayor', () => {
    expect(computeResize(3000, 4000)).toEqual({ width: 960, height: 1280 });
  });
  it('devuelve null si no hace falta', () => {
    expect(computeResize(800, 600)).toBeNull();
  });
});
