import type { ComponentType } from 'react';
import type { PetMapProps } from './PetMap.types';

export type { PetMapProps };

/** Mapa web con Leaflet + OpenStreetMap (sin API key). Leaflet se carga de forma diferida. */
export function PetMap(props: PetMapProps) {
  if (typeof window === 'undefined') return null;
  const Impl = (require('./PetMapLeaflet') as { default: ComponentType<PetMapProps> }).default;
  return <Impl {...props} />;
}
