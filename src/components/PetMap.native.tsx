import { Text, View } from 'react-native';
import type { PetMapProps } from './PetMap.types';

/** El mapa en vivo es solo web (PWA). En nativo mostramos un aviso. */
export function PetMap(_props: PetMapProps) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>El mapa está disponible en la versión web.</Text>
    </View>
  );
}
