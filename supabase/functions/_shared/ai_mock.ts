import type { AiClient, Candidate, ImagePart, Scored } from './ai.ts';
import { descriptionToText } from './ai.ts';
import { EMBED_DIM } from './constants.ts';
import type { AiDescription } from './types.ts';

async function sha256(input: string | Uint8Array): Promise<Uint8Array> {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource));
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BREEDS = ['mestizo tipo labrador', 'mestizo de tamaño mediano', 'criollo', 'mestizo tipo pastor', 'mestizo tipo beagle'];
const COLORS = ['marrón', 'negro', 'blanco', 'dorado', 'gris', 'canela'];
const SIZES = ['small', 'medium', 'large'] as const;
const AGES = ['cachorro (3 meses)', 'joven (1 año)', 'adulto (3 años)', 'adulto (5 años)'];
const MARKS = ['mancha blanca en el pecho', 'oreja caída', 'cola corta', 'mancha oscura en el hocico'];
const COLLARS = ['collar rojo', 'collar azul', 'sin collar', 'collar negro'];

function normalize(v: number[]): number[] {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}

export function createMockClient(): AiClient {
  return {
    async describePet(images: ImagePart[]): Promise<AiDescription> {
      const h = await sha256(images[0]?.base64 ?? '');
      const species = h[0] % 2 === 0 ? 'dog' : 'cat';
      const color = COLORS[h[1] % COLORS.length];
      const color2 = COLORS[(h[1] + 1 + (h[2] % 3)) % COLORS.length];
      const size = SIZES[h[3] % 3];
      const mark = MARKS[h[4] % MARKS.length];
      const collar = COLLARS[h[5] % COLLARS.length];
      const breed = species === 'dog' ? BREEDS[h[6] % BREEDS.length] : 'gato doméstico de pelo corto';
      const age = AGES[h[7] % AGES.length];
      const noun = species === 'dog' ? 'perro' : 'gato';
      return {
        species,
        breed_guess: breed,
        colors: [color, color2],
        size,
        coat: 'pelo corto',
        estimated_age: age,
        distinctive_marks: [mark],
        collar,
        suggested_description: `${noun[0].toUpperCase()}${noun.slice(1)} ${breed} de pelaje ${color} y ${color2}, ${mark}, ${collar}. Tamaño ${size === 'small' ? 'pequeño' : size === 'medium' ? 'mediano' : 'grande'}, aspecto ${age}.`,
      };
    },

    async embed(text: string): Promise<number[]> {
      const h = await sha256(text);
      const seed = (h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3];
      const rnd = mulberry32(seed);
      return normalize(Array.from({ length: EMBED_DIM }, () => rnd() * 2 - 1));
    },

    async comparePets(query, candidates: Candidate[]): Promise<Scored[]> {
      const q = await this.embed(descriptionToText(query.description));
      return Promise.all(
        candidates.map(async (c) => {
          const v = await this.embed(descriptionToText(c.description));
          const cos = v.reduce((s, x, i) => s + x * q[i], 0);
          return cos > 0.99
            ? { id: c.id, score: 93, reasons: ['mismo color de pelaje', 'mismo tamaño'] }
            : { id: c.id, score: 20, reasons: ['mismo color de pelaje', 'mismo tamaño'] };
        }),
      );
    },
  };
}
