import { render } from '@testing-library/react-native';
// Se fuerza la implementación web (jest-expo resolvería PetMap.native).
const { PetMap } = require('./PetMap.tsx') as typeof import('./PetMap');

// Leaflet necesita `window`/DOM: se mockea la implementación diferida.
jest.mock('./PetMapLeaflet', () => ({ __esModule: true, default: () => null }));

describe('PetMap', () => {
  it('renderiza sin romper con Leaflet mockeado', async () => {
    (global as { window?: unknown }).window ??= {};
    await render(<PetMap pins={[]} onPinPress={() => {}} />);
  });
});
