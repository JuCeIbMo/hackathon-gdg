import type { LatLng } from '@/types';

/** Elegir en el mapa es solo web (PWA). En nativo AlertSettings oculta ese botón. */
export function HomePicker(_props: { initial?: LatLng | null; onPick: (p: LatLng) => void }) {
  return null;
}
