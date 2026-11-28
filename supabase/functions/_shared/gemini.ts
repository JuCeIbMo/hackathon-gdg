import type { AiClient, Candidate, ImagePart, Scored } from './ai.ts';
import { descriptionToText } from './ai.ts';
import {
  AI_TIMEOUT_MS, DEFAULT_EMBED_MODEL, DEFAULT_FALLBACK_MODELS, DEFAULT_GEMINI_MODEL, EMBED_DIM, GEMINI_BASE,
} from './constants.ts';
import { localCompare } from './local_compare.ts';
import type { AiDescription } from './types.ts';

const DESCRIBE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    species: { type: 'STRING', enum: ['dog', 'cat', 'other'] },
    breed_guess: { type: 'STRING' },
    colors: { type: 'ARRAY', items: { type: 'STRING' } },
    size: { type: 'STRING', enum: ['small', 'medium', 'large'] },
    coat: { type: 'STRING' },
    estimated_age: { type: 'STRING' },
    distinctive_marks: { type: 'ARRAY', items: { type: 'STRING' } },
    collar: { type: 'STRING' },
    suggested_description: { type: 'STRING' },
  },
  required: ['species', 'breed_guess', 'colors', 'size', 'coat', 'estimated_age', 'distinctive_marks', 'collar', 'suggested_description'],
};

const COMPARE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      id: { type: 'STRING' },
      score: { type: 'INTEGER' },
      reasons: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['id', 'score', 'reasons'],
  },
};

const DESCRIBE_PROMPT = `Eres un asistente de una plataforma de mascotas perdidas y encontradas en Tarija, Bolivia.
Analiza la(s) foto(s) y responde SOLO con un JSON con exactamente estas claves:
species ("dog" | "cat" | "other"), breed_guess (raza probable o "mestizo", en español), colors (lista de colores en español),
size ("small" | "medium" | "large"), coat (tipo de pelaje en español), estimated_age (edad aproximada en español, ej. "adulto (3 años)"),
distinctive_marks (lista de señas particulares en español), collar (descripción del collar o "sin collar"),
suggested_description (2 a 3 frases en español para publicar la mascota, con rasgos concretos).
Si en la imagen no hay una mascota, usa species "other" y describe brevemente lo que ves.
Escribe TODO el texto en español de Bolivia (nunca en inglés); solo los valores de species y size van con los códigos indicados.`;

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };
const img = (i: ImagePart): Part => ({ inline_data: { mime_type: i.mimeType, data: i.base64 } });

class HttpError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

type FetchFn = typeof fetch;

async function post(f: FetchFn, url: string, key: string, body: unknown, timeoutMs: number): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await f(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new HttpError(r.status, `gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function textOf(res: any): string {
  const t = res?.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('');
  if (!t) throw new Error('gemini: respuesta vacía');
  return t;
}

/** Heurística barata: ¿el texto parece inglés? */
export function looksEnglish(t: unknown): boolean {
  if (typeof t !== 'string') return false;
  const s = ` ${t.toLowerCase().replace(/[.,;:!?]/g, ' ')} `;
  const en = (s.match(/ (the|and|with|is|a dog|this|has|are|his|her|its|of the|dog|puppy|wearing) /g) ?? []).length;
  const es = (s.match(/ (el|la|los|las|y|con|de|un|una|es|tiene|perro|gato|pelaje|collar) /g) ?? []).length;
  return en >= 2 && en > es;
}

const list = (s: string | undefined, dflt: string) =>
  (s ?? dflt).split(',').map((x) => x.trim()).filter(Boolean);

export function createGeminiClient(env: (k: string) => string | undefined, fetchFn: FetchFn = fetch): AiClient {
  const key = env('GEMINI_API_KEY');
  const models = [env('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL, ...list(env('GEMINI_FALLBACK_MODELS') || undefined, DEFAULT_FALLBACK_MODELS)]
    .filter((m, i, a) => a.indexOf(m) === i);
  const embedModel = env('GEMINI_EMBED_MODEL') || DEFAULT_EMBED_MODEL;
  const timeoutMs = Number(env('AI_TIMEOUT_MS')) || AI_TIMEOUT_MS;
  const need = () => {
    if (!key) throw new Error('GEMINI_API_KEY no configurada');
    return key;
  };

  /** Cadena de modelos: pasa al siguiente ante timeout, 404, 429 o 5xx. */
  const generate = async (parts: Part[], responseSchema: unknown, validate?: (o: any) => void) => {
    const k = need();
    let last: unknown;
    for (const model of models) {
      const t0 = Date.now();
      try {
        const res = await post(fetchFn, `${GEMINI_BASE}/${model}:generateContent`, k, {
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema,
            thinkingConfig: { thinkingLevel: 'minimal' },
          },
        }, timeoutMs);
        const out = JSON.parse(textOf(res));
        validate?.(out);
        console.log(`ai: ${model} respondió en ${Date.now() - t0} ms`);
        return out;
      } catch (e) {
        last = e;
        const ms = Date.now() - t0;
        const retryable = e instanceof HttpError
          ? e.status === 404 || e.status === 429 || e.status >= 500
          : true; // timeout/abort, red, respuesta vacía o JSON inválido
        console.warn(`ai: ${model} falló tras ${ms} ms: ${(e as Error).message}`);
        if (!retryable) break;
      }
    }
    throw last ?? new Error('gemini: sin modelos');
  };

  const embed = async (text: string): Promise<number[]> => {
    let last: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await post(fetchFn, `${GEMINI_BASE}/${embedModel}:embedContent`, need(), {
          model: `models/${embedModel}`,
          content: { parts: [{ text }] },
          outputDimensionality: EMBED_DIM,
        }, timeoutMs);
        const v: number[] | undefined = r?.embedding?.values;
        if (!v || v.length !== EMBED_DIM) throw new Error('gemini: embedding inválido');
        return v;
      } catch (e) {
        last = e;
        if (e instanceof HttpError && e.status >= 400 && e.status < 500 && e.status !== 404 && e.status !== 429) break;
        console.warn(`ai: embed intento ${attempt + 1} falló: ${(e as Error).message}`);
      }
    }
    throw last;
  };

  return {
    async describePet(images: ImagePart[]): Promise<AiDescription> {
      return await generate([{ text: DESCRIBE_PROMPT }, ...images.map(img)], DESCRIBE_SCHEMA, (o) => {
        if (looksEnglish(o?.suggested_description)) throw new Error('respuesta en inglés');
      });
    },

    embed,

    async comparePets(query, candidates: Candidate[]): Promise<Scored[]> {
      if (candidates.length === 0) return [];
      const parts: Part[] = [
        {
          text: `Compara la mascota de CONSULTA con cada CANDIDATO y decide si podría ser el mismo animal.
Para cada candidato responde un JSON (lista) con: id (el mismo que se te da), score (entero 0 a 100, probabilidad de que sea el mismo animal)
y reasons (2 a 4 frases cortas en español con rasgos concretos coincidentes, por ejemplo "collar rojo", "mancha blanca en el pecho").
Sé estricto: razas, colores o señas distintas implican score bajo.`,
        },
        { text: `CONSULTA. Descriptor: ${JSON.stringify(query.description)}` },
        ...query.images.map(img),
      ];
      for (const c of candidates) {
        parts.push({ text: `CANDIDATO id=${c.id}. Descriptor: ${JSON.stringify(c.description)}` }, ...c.images.map(img));
      }
      try {
        const out = (await generate(parts, COMPARE_SCHEMA)) as Scored[];
        return out.map((s) => ({
          id: String(s.id),
          score: Math.max(0, Math.min(100, Math.round(Number(s.score) || 0))),
          reasons: Array.isArray(s.reasons) ? s.reasons.map(String).slice(0, 4) : [],
        }));
      } catch (e) {
        console.warn(`ai: comparePets cae a comparación local: ${(e as Error).message}`);
        return await compareLocally(query, candidates, embed);
      }
    },
  };
}

async function compareLocally(
  query: { description: AiDescription },
  candidates: Candidate[],
  embed: (t: string) => Promise<number[]>,
): Promise<Scored[]> {
  let q: number[] | null = null;
  const byId: Record<string, number[] | null> = {};
  try {
    q = await embed(descriptionToText(query.description));
    await Promise.all(candidates.map(async (c) => {
      byId[c.id] = await embed(descriptionToText(c.description)).catch(() => null);
    }));
  } catch (e) {
    console.warn(`ai: sin embeddings para comparación local: ${(e as Error).message}`);
  }
  return localCompare(query, candidates, { query: q, byId });
}
