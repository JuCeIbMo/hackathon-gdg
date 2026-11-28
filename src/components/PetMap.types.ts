import type { Pin } from '@/lib/mapPins';
import type { LatLng } from '@/types';

export type PetMapProps = {
  pins: Pin[];
  center?: LatLng;
  onPinPress: (p: Pin) => void;
  polyline?: LatLng[];
};
