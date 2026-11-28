/// <reference lib="deno.ns" />
import { serviceClient, userClient } from '../_shared/clients.ts';
import { handle } from './handler.ts';

Deno.serve((req) =>
  handle(req, {
    async getUserId(r) {
      if (!r.headers.get('Authorization')) return null;
      const { data, error } = await userClient(r).auth.getUser();
      return error || !data.user ? null : data.user.id;
    },
    async upsertSubscription(row) {
      const { error } = await serviceClient().from('push_subscriptions').upsert(row, { onConflict: 'endpoint' });
      if (error) throw error;
    },
  })
);
