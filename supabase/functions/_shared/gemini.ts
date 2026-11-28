import type { AiClient, Candidate, ImagePart, Scored } from './ai.ts';
import { AI_TIMEOUT_MS, DEFAULT_EMBED_MODEL, DEFAULT_GEMINI_MODEL, EMBED_DIM, GEMINI_BASE } from './constants.ts';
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
Escribe todo el texto en español.`;

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };
const img = (i: ImagePart): Part => ({ inline_data: { mime_type: i.mimeType, data: i.base64 } });

async function post(url: string, key: string, body: unknown): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function textOf(res: any): string {
  const t = res?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('');
  if (!t) throw new Error('gemini: respuesta vacía');
  return t;
}

export function createGeminiClient(env: (k: string) => string | undefined): AiClient {
  const key = env('GEMINI_API_KEY');
  const model = env('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;
  const embedModel = env('GEMINI_EMBED_MODEL') || DEFAULT_EMBED_MODEL;
  const need = () => {
    if (!key) throw new Error('GEMINI_API_KEY no configurada');
    return key;
  };
  const generate = (parts: Part[], responseSchema: unknown) =>
    post(`${GEMINI_BASE}/${model}:generateContent`, need(), {
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema },
    }).then((r) => JSON.parse(textOf(r)));

  return {
    async describePet(images: ImagePart[]): Promise<AiDescription> {
      return await generate([{ text: DESCRIBE_PROMPT }, ...images.map(img)], DESCRIBE_SCHEMA);
    },

    async embed(text: string): Promise<number[]> {
      const r = await post(`${GEMINI_BASE}/${embedModel}:embedContent`, need(), {
        model: `models/${embedModel}`,
        content: { parts: [{ text }] },
        outputDimensionality: EMBED_DIM,
      });
      const v: number[] | undefined = r?.embedding?.values;
      if (!v || v.length !== EMBED_DIM) throw new Error('gemini: embedding inválido');
      return v;
    },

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
      const out = (await generate(parts, COMPARE_SCHEMA)) as Scored[];
      return out.map((s) => ({
        id: String(s.id),
        score: Math.max(0, Math.min(100, Math.round(Number(s.score) || 0))),
        reasons: Array.isArray(s.reasons) ? s.reasons.map(String).slice(0, 4) : [],
      }));
    },
  };
}
