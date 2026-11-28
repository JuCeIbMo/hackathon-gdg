import type { PetCard } from '@/types';

export type PetMapProps = {
  pets: PetCard[];
  selectedId: string | null;
  /** `null` = se tocó el mapa vacío (deseleccionar). */
  onSelect: (id: string | null) => void;
};
