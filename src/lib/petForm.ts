import { z } from 'zod';
import { normalizeBoPhone } from './contact';

export const COORDS_MSG = 'Marca la ubicación: usa el GPS o elige en el mapa';
const optionalText = z.string().trim().optional();

export const petFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre'),
  species: z.enum(['dog', 'cat', 'other'], { error: 'Elige la especie' }),
  status: z.enum(['adoption', 'lost', 'found'], { error: 'Elige el tipo de publicación' }),
  description: z.string().trim().min(10, 'Describe un poco más (mínimo 10 caracteres)'),
  location_text: z.string().trim().min(3, 'Indica la zona o barrio'),
  contact_phone: z
    .string()
    .refine((v) => normalizeBoPhone(v) !== null, 'Ingresa un celular boliviano válido'),
  breed: optionalText,
  age: optionalText,
  gender: z.enum(['male', 'female', 'unknown']).optional(),
  size: z.enum(['small', 'medium', 'large']).optional(),
  lat: z.number({ error: COORDS_MSG }),
  lng: z.number({ error: COORDS_MSG }),
  contact_phone2: optionalText,
  contact_email: z.string().trim().email('Correo no válido').optional(),
  instagram: optionalText,
  facebook: optionalText,
});

export type PetFormValues = z.infer<typeof petFormSchema>;
