/// <reference lib="deno.ns" />
// Precalienta ai_cache con descripciones REALES de Gemini.
// Uso: deno run -A scripts/warm-ai-cache.ts [--db-url URL --service-key KEY] <img1> <img2> ...
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createGeminiClient } from '../supabase/functions/_shared/gemini.ts';
import { imageSha256 } from '../supabase/functions/_shared/ai_cache.ts';

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function flag(args: string[], name: string): string | undefined {
  const i = args.findIndex((a) => a === name || a.startsWith(`${name}=`));
  if (i < 0) return undefined;
  const [, v] = args[i].split('=');
  const val = v ?? args[i + 1];
  args.splice(i, v === undefined ? 2 : 1);
  return val;
}

async function readEnvFile(path: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const line of (await Deno.readTextFile(path)).split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

async function localSupabase(): Promise<{ url: string; key: string }> {
  const out = await new Deno.Command('npx', { args: ['supabase', 'status', '-o', 'env'], stdout: 'piped', stderr: 'null' }).output();
  const text = new TextDecoder().decode(out.stdout);
  const get = (k: string) => text.match(new RegExp(`^${k}="?([^"\\n]+)"?`, 'm'))?.[1];
  const url = get('API_URL'), key = get('SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('No se pudo leer `supabase status` (¿está corriendo supabase start?)');
  return { url, key };
}

const args = [...Deno.args];
let url = flag(args, '--db-url');
let key = flag(args, '--service-key');
if (args.length === 0) {
  console.error('Uso: deno run -A scripts/warm-ai-cache.ts [--db-url URL --service-key KEY] <img1> <img2> ...');
  Deno.exit(2);
}
if (!url || !key) ({ url, key } = await localSupabase());

const env = await readEnvFile('supabase/.env.local').catch(() => ({} as Record<string, string>));
const geminiKey = env.GEMINI_API_KEY || Deno.env.get('GEMINI_API_KEY');
if (!geminiKey) throw new Error('Falta GEMINI_API_KEY en supabase/.env.local');
const ai = createGeminiClient((k) => (k === 'GEMINI_API_KEY' ? geminiKey : env[k] ?? Deno.env.get(k)));
const db = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });

let failed = 0;
for (const path of args) {
  const bytes = await Deno.readFile(path);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const base64 = btoa(bin);
  const ext = path.split('.').pop()!.toLowerCase();
  const sha = await imageSha256(base64);
  let done = false;
  for (let attempt = 1; attempt <= 5 && !done; attempt++) {
    try {
      const t0 = Date.now();
      const description = await ai.describePet([{ mimeType: MIME[ext] ?? 'image/jpeg', base64 }]);
      const { error } = await db.from('ai_cache').upsert({ image_sha256: sha, description });
      if (error) throw error;
      console.log(`OK ${path} (${sha.slice(0, 8)}) en ${Date.now() - t0} ms: ${description.suggested_description}`);
      done = true;
    } catch (e) {
      console.warn(`intento ${attempt}/5 falló para ${path}: ${(e as Error).message}`);
      if (attempt < 5) await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)));
    }
  }
  if (!done) {
    failed++;
    console.error(`FALLÓ ${path}`);
  }
}
Deno.exit(failed ? 1 : 0);
