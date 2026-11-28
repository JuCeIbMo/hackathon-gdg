/// <reference lib="deno.ns" />
import { createAiClient } from '../_shared/ai.ts';
import { handle } from './handler.ts';

const ai = createAiClient((k) => Deno.env.get(k));
Deno.serve((req) => handle(req, { ai }));
