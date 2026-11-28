/// <reference lib="deno.ns" />
import { createCachedAiClient } from '../_shared/ai_cache.ts';
import { serviceClient, userClient } from '../_shared/clients.ts';
import { createPushSender } from '../_shared/notify.ts';
import { loadPhotos } from '../_shared/photos.ts';
import { handle } from './handler.ts';

const env = (k: string) => Deno.env.get(k);
const db = serviceClient();
const ai = createCachedAiClient(env, db);

Deno.serve(async (req) => {
  const push = await createPushSender(env);
  return handle(req, {
    db,
    ai,
    push,
    fetchImages: (urls, max) => loadPhotos(db, urls, max),
    async getCaller(r) {
      const auth = r.headers.get('Authorization') ?? '';
      if (!auth) return { userId: null, service: false };
      if (auth.replace(/^Bearer\s+/i, '') === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) {
        return { userId: null, service: true };
      }
      const { data, error } = await userClient(r).auth.getUser();
      return { userId: error || !data.user ? null : data.user.id, service: false };
    },
  });
});
