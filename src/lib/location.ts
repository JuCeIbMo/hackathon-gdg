import * as Location from 'expo-location';
import { TARIJA_CENTER } from './constants';
import type { LatLng } from '@/types';

/** Ubicación actual del dispositivo o null si no hay permiso / falla. */
export async function getCurrentLatLng(): Promise<LatLng | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({});
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return null;
  }
}

export async function getOriginOrTarija(): Promise<LatLng> {
  return (await getCurrentLatLng()) ?? TARIJA_CENTER;
}
