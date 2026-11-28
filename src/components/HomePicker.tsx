import { useState } from 'react';
import { Text, View } from 'react-native';
import { APIProvider, AdvancedMarker, Map } from '@vis.gl/react-google-maps';
import { Button } from './Button';
import { TARIJA_CENTER } from '@/lib/constants';
import type { LatLng } from '@/types';

/** Mapa para marcar "mi zona" con un toque. Solo web. */
export function HomePicker({ initial, onPick }: { initial?: LatLng | null; onPick: (p: LatLng) => void }) {
  const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
  const [sel, setSel] = useState<LatLng | null>(initial ?? null);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ height: 240, borderRadius: 12, overflow: 'hidden' }}>
        <APIProvider apiKey={key}>
          <Map
            mapId="DEMO_MAP_ID"
            style={{ width: '100%', height: '100%' }}
            defaultCenter={initial ?? TARIJA_CENTER}
            defaultZoom={14}
            gestureHandling="greedy"
            disableDefaultUI
            zoomControl
            onClick={(e) => e.detail.latLng && setSel({ lat: e.detail.latLng.lat, lng: e.detail.latLng.lng })}
          >
            {sel && <AdvancedMarker position={sel} />}
          </Map>
        </APIProvider>
      </View>
      <Text style={{ fontSize: 13, color: '#6B7280' }}>
        {sel ? 'Toca otro punto para moverlo.' : 'Toca el mapa para marcar tu zona.'}
      </Text>
      <Button icon="checkmark" label="Guardar esta ubicación" disabled={!sel} onPress={() => sel && onPick(sel)} />
    </View>
  );
}

