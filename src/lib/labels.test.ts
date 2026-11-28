import { STATUS_LABEL, SPECIES_LABEL, STATUS_COLOR } from './labels';
import { theme } from '@/theme';

test('etiquetas de estado y especie en español', () => {
  expect(STATUS_LABEL).toEqual({ adoption: 'En adopción', lost: 'Perdida', found: 'Encontrada', resolved: 'Resuelta' });
  expect(SPECIES_LABEL).toEqual({ dog: 'Perro', cat: 'Gato', other: 'Otro' });
});

test('STATUS_COLOR toma los colores del tema', () => {
  expect(STATUS_COLOR).toEqual({
    lost: theme.colors.lost,
    found: theme.colors.found,
    adoption: theme.colors.adoption,
    resolved: theme.colors.resolved,
  });
});
