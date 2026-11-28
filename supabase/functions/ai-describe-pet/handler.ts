import type { AiClient, ImagePart } from '../_shared/ai.ts';
import { MAX_IMAGES, MAX_IMAGE_BASE64_CHARS } from '../_shared/constants.ts';
import { corsPreflight, json } from '../_shared/http.ts';

export interface Deps { ai: AiClient }

function validImages(x: unknown): ImagePart[] | null {
  if (!Array.isArray(x) || x.length < 1 || x.length > MAX_IMAGES) return null;
  for (const i of x) {
    if (!i || typeof i.base64 !== 'string' || typeof i.mimeType !== 'string') return null;
    if (!i.base64 || i.base64.length > MAX_IMAGE_BASE64_CHARS) return null;
    if (!/^image\//.test(i.mimeType)) return null;
  }
  return x as ImagePart[];
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const pre = corsPreflight(req);
  if (pre) return pre;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const images = validImages(body?.images);
  if (!images) return json({ error: 'images_required' }, 400);

  try {
    return json(await deps.ai.describePet(images));
  } catch (e) {
    console.error('ai-describe-pet', e);
    return json({ error: 'ai_unavailable' }, 502);
  }
}
