import { petsToPins, PIN_COLOR } from './mapPins';
import { theme } from '@/theme';
import type { PetCard } from '@/types';

const base = {
  owner_id: 'o', name: 'Rocky', species: 'dog', breed: null, age: null, gender: null, size: null,
  description: '', location_text: '', photos: [], contact_phone: '1', contact_phone2: null,
  contact_email: null, instagram: null, facebook: null, resolution_type: null, resolved_at: null,
  lost_at: null, created_at: '', updated_at: '', owner_name: 'x', owner_verified: false, cover_url: 'u',
} as const;
const pet = (o: Partial<PetCard>) => ({ ...base, id: 'p', status: 'lost', lat: -21.5, lng: -64.7, ...o }) as PetCard;

describe('petsToPins', () => {
  it('lost con coords + sighting; excluye sin coords y resueltas', () => {
    const pets = [
      pet({ id: 'a' }),
      pet({ id: 'b', lat: null, lng: null }),
      pet({ id: 'c', status: 'resolved' }),
    ];
    const pins = petsToPins(pets, [{ id: 's1', pet_id: 'a', lat: -21.6, lng: -64.8, seen_at: '2026-01-01' }]);
    expect(pins).toHaveLength(2);
    expect(pins.map((p) => p.kind).sort()).toEqual(['lost', 'sighting']);
    expect(pins.find((p) => p.kind === 'sighting')?.petId).toBe('a');
  });
  it('ignora avistamientos de mascotas no perdidas', () => {
    const pins = petsToPins([pet({ id: 'f', status: 'found' })], [{ id: 's', pet_id: 'f', lat: 1, lng: 1, seen_at: '' }]);
    expect(pins.map((p) => p.kind)).toEqual(['found']);
  });
});

describe('PIN_COLOR', () => {
  it('colores del tema', () => {
    expect(PIN_COLOR.lost).toBe(theme.colors.lost);
    expect(PIN_COLOR.sighting).toBe(theme.colors.sighting);
  });
});
