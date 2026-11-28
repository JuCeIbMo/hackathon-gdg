// Copia de AiDescription (src/types.ts). Mantener en sincronía.
export type Species = 'dog' | 'cat' | 'other';
export type Size = 'small' | 'medium' | 'large';

export type AiDescription = {
  species: Species;
  breed_guess: string;
  colors: string[];
  size: Size;
  coat: string;
  estimated_age: string;
  distinctive_marks: string[];
  collar: string;
  suggested_description: string;
};
