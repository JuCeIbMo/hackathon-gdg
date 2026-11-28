/// <reference lib="deno.ns" />
import { serviceClient, userClient } from '../_shared/clients.ts';
import { createPushSender } from '../_shared/notify.ts';
import { handle } from './handler.ts';

const db = serviceClient();
Deno.serve(async (req) => {
  const push = await createPushSender((k) => Deno.env.get(k));
  return handle(req, {
    db,
    push,
    async getUserId(r) {
      if (!r.headers.get('Authorization')) return null;
      const { data, error } = await userClient(r).auth.getUser();
      return error || !data.user ? null : data.user.id;
    },
  });
});
