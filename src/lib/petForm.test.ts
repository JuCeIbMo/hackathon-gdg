import { petFormSchema } from './petForm';

const valid = {
  name: 'Luna', species: 'dog', status: 'lost',
  description: 'Perrita café con collar rojo', location_text: 'El Molino',
  contact_phone: '70012345', lat: -21.5355, lng: -64.7296,
};

describe('petFormSchema', () => {
  it('acepta datos válidos', () => {
    expect(petFormSchema.safeParse(valid).success).toBe(true);
  });
  it('exige coordenadas', () => {
    const { lat, lng, ...sin } = valid;
    const r = petFormSchema.safeParse(sin);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('Marca la ubicación: usa el GPS o elige en el mapa');
  });
  it('rechaza un teléfono no boliviano con mensaje claro', () => {
    const r = petFormSchema.safeParse({ ...valid, contact_phone: '4664455' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.message)).toContain('Ingresa un celular boliviano válido');
  });
  it('rechaza estado resolved y descripción corta', () => {
    expect(petFormSchema.safeParse({ ...valid, status: 'resolved' }).success).toBe(false);
    expect(petFormSchema.safeParse({ ...valid, description: 'corta' }).success).toBe(false);
  });
});
