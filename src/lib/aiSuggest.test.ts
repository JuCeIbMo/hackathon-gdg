import { applyAiSuggestions } from './aiSuggest';
import type { AiDescription } from '@/types';

const aiPerro: AiDescription = {
  species: 'dog',
  breed_guess: 'mestizo tipo labrador',
  colors: ['dorado'],
  size: 'medium',
  coat: 'pelo corto',
  estimated_age: 'adulto (3 años)',
  distinctive_marks: ['mancha blanca en el pecho'],
  collar: 'collar rojo',
  suggested_description: 'Perro mestizo dorado con collar rojo y mancha blanca en el pecho.',
};

describe('applyAiSuggestions', () => {
  it('completa los campos y los marca como sugeridos', () => {
    const r = applyAiSuggestions({}, aiPerro, new Set());
    expect(r.values).toMatchObject({
      species: 'dog',
      breed: 'mestizo tipo labrador',
      size: 'medium',
      age: 'adulto (3 años)',
      description: aiPerro.suggested_description,
    });
    expect([...r.suggested].sort()).toEqual(['age', 'breed', 'description', 'size', 'species']);
  });

  it('respeta los campos tocados por el usuario', () => {
    const r = applyAiSuggestions({ description: 'mía' }, aiPerro, new Set(['description']));
    expect(r.values.description).toBe('mía');
    expect(r.suggested.has('description')).toBe(false);
    expect(r.suggested.has('species')).toBe(true);
  });

  it('con species other solo aplica la descripción', () => {
    const r = applyAiSuggestions({}, { ...aiPerro, species: 'other' }, new Set());
    expect(r.values.species).toBeUndefined();
    expect(r.values.breed).toBeUndefined();
    expect(r.values.description).toBe(aiPerro.suggested_description);
    expect([...r.suggested]).toEqual(['description']);
  });

  it('no muta los valores de entrada', () => {
    const input = { name: 'Luna' };
    const r = applyAiSuggestions(input, aiPerro, new Set());
    expect(input).toEqual({ name: 'Luna' });
    expect(r.values.name).toBe('Luna');
  });
});
