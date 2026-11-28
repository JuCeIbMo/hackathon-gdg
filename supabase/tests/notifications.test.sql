begin;
select plan(9);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n1@test.dev', '{"name":"Uno"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'n2@test.dev', '{"name":"Dos"}', now(), now());

-- service_role (postgres en el test) inserta notificaciones y suscripciones
insert into public.notifications (user_id, type, title) values
  ('00000000-0000-0000-0000-0000000000c1', 'match', 'Para uno'),
  ('00000000-0000-0000-0000-0000000000c2', 'sighting', 'Para dos');
insert into public.push_subscriptions (user_id, endpoint, subscription) values
  ('00000000-0000-0000-0000-0000000000c1', 'https://push.example/uno', '{}'),
  ('00000000-0000-0000-0000-0000000000c2', 'https://push.example/dos', '{}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

select results_eq($$select title from public.notifications$$, $$values ('Para uno')$$,
  'el usuario solo ve sus notificaciones');
select results_eq($$select count(*)::int from public.push_subscriptions$$, $$values (1)$$,
  'el usuario solo ve sus suscripciones');

select throws_ok($$
  insert into public.notifications (user_id, type, title)
  values ('00000000-0000-0000-0000-0000000000c1', 'match', 'falsa')
$$, '42501', null, 'authenticated no inserta notificaciones');

select throws_ok($$
  insert into public.notifications (user_id, type, title)
  values ('00000000-0000-0000-0000-0000000000c2', 'match', 'falsa')
$$, '42501', null, 'authenticated no inserta notificaciones a otros');

select lives_ok($$update public.notifications set read_at = now()$$, 'marca las propias como leídas');

select results_eq($$
  with u as (update public.notifications set read_at = now() where user_id = '00000000-0000-0000-0000-0000000000c2' returning 1)
  select count(*)::int from u
$$, $$values (0)$$, 'no actualiza notificaciones ajenas');

select throws_ok($$update public.notifications set title = 'hack'$$, '42501', null,
  'solo se puede actualizar read_at');

select results_eq($$
  with d as (delete from public.push_subscriptions where user_id = '00000000-0000-0000-0000-0000000000c2' returning 1)
  select count(*)::int from d
$$, $$values (0)$$, 'no borra suscripciones ajenas');

select throws_ok($$
  insert into public.push_subscriptions (user_id, endpoint, subscription)
  values ('00000000-0000-0000-0000-0000000000c1', 'https://push.example/x', '{}')
$$, '42501', null, 'las suscripciones se escriben solo vía push-subscribe (service_role)');

select * from finish();
rollback;
