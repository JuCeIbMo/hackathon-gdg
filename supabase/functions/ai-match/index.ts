/// <reference lib="deno.ns" />
import { createCachedAiClient } from '../_shared/ai_cache.ts';
import { serviceClient } from '../_shared/clients.ts';
import { loadPhotos } from '../_shared/photos.ts';
import { handle } from './handler.ts';

const ai = createCachedAiClient((k) => Deno.env.get(k), serviceClient());
const db = serviceClient();
Deno.serve((req) => handle(req, { db, ai, fetchImages: (urls, max) => loadPhotos(db, urls, max) }));
