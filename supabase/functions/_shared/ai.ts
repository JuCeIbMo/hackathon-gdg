import type { AiDescription } from './types.ts';
import { createGeminiClient } from './gemini.ts';
import { createMockClient } from './ai_mock.ts';

export interface ImagePart { mimeType: string; base64: string }
export interface Candidate { id: string; images: ImagePart[]; description: AiDescription }
export interface Scored { id: string; score: number; reasons: string[] } // score 0..100
export interface AiClient {
  describePet(images: ImagePart[]): Promise<AiDescription>;
  embed(text: string): Promise<number[]>; // length 768
  comparePets(
    query: { images: ImagePart[]; description: AiDescription },
    candidates: Candidate[],
  ): Promise<Scored[]>;
}

export function createAiClient(env: (k: string) => string | undefined): AiClient {
  if (env('AI_MOCK') === '1') return createMockClient();
  return createGeminiClient(env);
}

export function descriptionToText(d: AiDescription): string {
  return [
    `especie: ${d.species}`,
    `raza: ${d.breed_guess}`,
    `colores: ${d.colors.join(', ')}`,
    `tamaño: ${d.size}`,
    `pelaje: ${d.coat}`,
    `edad: ${d.estimated_age}`,
    `señas: ${d.distinctive_marks.join(', ')}`,
    `collar: ${d.collar}`,
    d.suggested_description,
  ].join('. ');
}
