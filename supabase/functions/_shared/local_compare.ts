import type { Scored } from './ai.ts';
import type { AiDescription } from './types.ts';

export const COS_LOW = 0.75; // cos <= COS_LOW -> 30
export const COS_HIGH = 0.95; // cos >= COS_HIGH -> 95

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Mapa lineal calibrado coseno -> 0..100. */
export function cosToScore(cos: number): number {
  const t = (cos - COS_LOW) / (COS_HIGH - COS_LOW);
  return Math.round(Math.max(30, Math.min(95, 30 + t * 65)));
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const SPECIES_ES: Record<string, string> = { dog: 'perro', cat: 'gato', other: 'mascota' };
const SIZE_ES: Record<string, string> = { small: 'pequeño', medium: 'mediano', large: 'grande' };
const NO_COLLAR = /^(sin|no|ninguno)/;

export function describeOverlap(q: AiDescription, c: AiDescription): string[] {
  const reasons: string[] = [];
  if (q.species === c.species) reasons.push(`misma especie (${SPECIES_ES[q.species] ?? q.species})`);
  const cc = new Set(c.colors.map(norm));
  const shared = q.colors.filter((x) => cc.has(norm(x)));
  if (shared.length) reasons.push(`mismo color ${shared.join(' y ')}`);
  if (q.size === c.size) reasons.push(`mismo tamaño ${SIZE_ES[q.size] ?? q.size}`);
  const cm = new Set(c.distinctive_marks.map(norm));
  const marks = q.distinctive_marks.filter((x) => cm.has(norm(x)));
  if (marks.length) reasons.push(`misma seña: ${marks[0]}`);
  const qc = norm(q.collar), ccol = norm(c.collar);
  if (qc && qc === ccol && !NO_COLLAR.test(qc)) reasons.push(`mismo collar (${q.collar})`);
  if (q.coat && norm(q.coat) === norm(c.coat)) reasons.push(`mismo pelaje (${q.coat})`);
  const out = reasons.slice(0, 4);
  if (out.length < 2) out.push('descripción general similar');
  return out;
}

/**
 * Comparación local, sin IA generativa. `embeddings.query` / `embeddings.byId` pueden venir
 * vacíos; entonces el puntaje se estima solo con los campos del descriptor.
 */
export function localCompare(
  query: { description: AiDescription },
  candidates: { id: string; description: AiDescription }[],
  embeddings: { query?: number[] | null; byId?: Record<string, number[] | null | undefined> },
): Scored[] {
  return candidates.map((c) => {
    const q = query.description, d = c.description;
    const ev = embeddings.byId?.[c.id];
    let score: number;
    if (embeddings.query && ev) {
      score = cosToScore(cosine(embeddings.query, ev));
    } else {
      const sameColor = q.colors.some((x) => d.colors.map(norm).includes(norm(x)));
      score = 30 + (sameColor ? 20 : 0) + (q.size === d.size ? 10 : 0) + (norm(q.collar) === norm(d.collar) ? 10 : 0);
    }
    if (q.species !== d.species) score = Math.min(score, 20);
    return { id: c.id, score, reasons: describeOverlap(q, d) };
  });
}
