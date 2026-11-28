import { render, screen } from '@testing-library/react-native';
import { PetCard } from './PetCard';
import type { PetCard as PetCardType } from '@/types';

const pet: PetCardType = {
  id: '1', owner_id: 'o', name: 'Luna', species: 'dog', breed: null, age: null, gender: null,
  size: null, status: 'lost', description: 'Perrita café', location_text: 'El Molino',
  lat: null, lng: null, photos: [], contact_phone: '70000000', contact_phone2: null,
  contact_email: null, instagram: null, facebook: null, resolution_type: null, resolved_at: null,
  lost_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  owner_name: 'Ana', owner_verified: true, cover_url: null,
};

describe('PetCard', () => {
  it('muestra estado, nombre, zona, publicador y verificación', async () => {
    await render(<PetCard pet={pet} />);
    expect(screen.getByText('Perdida')).toBeTruthy();
    expect(screen.getByText('Luna')).toBeTruthy();
    expect(screen.getByText('El Molino')).toBeTruthy();
    expect(screen.getByText('Publicado por Ana')).toBeTruthy();
    expect(screen.getByText('Verificado')).toBeTruthy();
  });
  it('muestra la distancia', async () => {
    await render(<PetCard pet={pet} distanceKm={0.8} />);
    expect(screen.getByText('800 m')).toBeTruthy();
  });
  it('oculta Verificado si no lo está', async () => {
    await render(<PetCard pet={{ ...pet, owner_verified: false }} />);
    expect(screen.queryByText('Verificado')).toBeNull();
  });
});
