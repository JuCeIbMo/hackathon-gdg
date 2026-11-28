import type { Pin } from '@/lib/mapPins';
import type { LatLng } from '@/types';

export type PetMapProps = {
  pins: Pin[];
  center?: LatLng;
  onPinPress: (p: Pin) => void;
  polyline?: LatLng[];
  /** Toque en una zona vacía del mapa. */
  onMapPress?: (p: LatLng) => void;
  /** Pin resaltado (se agranda y queda encima). */
  selectedId?: string | null;
  /** Zoom inicial (por defecto 14). */
  zoom?: number;
};
