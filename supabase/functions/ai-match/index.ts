/// <reference lib="deno.ns" />
import { createAiClient } from '../_shared/ai.ts';
import { serviceClient } from '../_shared/clients.ts';
import { loadPhotos } from '../_shared/photos.ts';
import { handle } from './handler.ts';

const ai = createAiClient((k) => Deno.env.get(k));
const db = serviceClient();
Deno.serve((req) => handle(req, { db, ai, fetchImages: (urls, max) => loadPhotos(db, urls, max) }));
