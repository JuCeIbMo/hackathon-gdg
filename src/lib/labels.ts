import type { PetStatus, Species } from '@/types';
import { theme } from '@/theme';

export const STATUS_LABEL: Record<PetStatus, string> = {
  adoption: 'En adopción',
  lost: 'Perdida',
  found: 'Encontrada',
  resolved: 'Resuelta',
};

export const SPECIES_LABEL: Record<Species, string> = {
  dog: 'Perro',
  cat: 'Gato',
  other: 'Otro',
};

export const STATUS_COLOR: Record<PetStatus, string> = {
  adoption: theme.colors.adoption,
  lost: theme.colors.lost,
  found: theme.colors.found,
  resolved: theme.colors.resolved,
};
