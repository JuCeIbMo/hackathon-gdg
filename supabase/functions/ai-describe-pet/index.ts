/// <reference lib="deno.ns" />
import { createCachedAiClient } from '../_shared/ai_cache.ts';
import { serviceClient } from '../_shared/clients.ts';
import { handle } from './handler.ts';

const ai = createCachedAiClient((k) => Deno.env.get(k), serviceClient());
Deno.serve((req) => handle(req, { ai }));
