import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './Button';
import { PetMap } from './PetMap';
import type { LatLng } from '@/types';
import { theme } from '@/theme';

/** Mapa para marcar "mi zona" con un toque. Solo web. */
export function HomePicker({ initial, onPick }: { initial?: LatLng | null; onPick: (p: LatLng) => void }) {
  const [sel, setSel] = useState<LatLng | null>(initial ?? null);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ height: 240, borderRadius: 12, overflow: 'hidden' }}>
        <PetMap
          pins={sel ? [{ id: 'home', kind: 'sighting', lat: sel.lat, lng: sel.lng, petId: '', title: 'Mi zona', photo: null }] : []}
          center={initial ?? undefined}
          onPinPress={() => {}}
          onMapPress={setSel}
        />
      </View>
      <Text style={{ fontSize: 13, color: theme.palette.inkSoft }}>
        {sel ? 'Toca otro punto para moverlo.' : 'Toca el mapa para marcar tu zona.'}
      </Text>
      <Button icon="checkmark" label="Guardar esta ubicación" disabled={!sel} onPress={() => sel && onPick(sel)} />
    </View>
  );
}

