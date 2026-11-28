begin;
select plan(8);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1@test.dev', '{"name":"Uno"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2@test.dev', '{"name":"Dos"}', now(), now());

-- v(d) = [1, d, 0, ...]: mayor d, mayor distancia coseno respecto de [1,0,...]
create function pg_temp.v(d float) returns extensions.vector language sql as
$$ select ('[1,' || d || repeat(',0', 766) || ']')::extensions.vector $$;

insert into public.pets (id, owner_id, name, species, status, description, location_text, contact_phone, embedding, created_at) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000d1', 'Propia', 'dog', 'found', 'x', 'x', '7', pg_temp.v(0.0), now()),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000d2', 'Cerca', 'dog', 'found', 'x', 'x', '7', pg_temp.v(0.1), now()),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000d2', 'Lejos', 'dog', 'found', 'x', 'x', '7', pg_temp.v(0.9), now()),
  ('00000000-0000-0000-0000-00000000e004', '00000000-0000-0000-0000-0000000000d2', 'Gato', 'cat', 'found', 'x', 'x', '7', pg_temp.v(0.0), now()),
  ('00000000-0000-0000-0000-00000000e005', '00000000-0000-0000-0000-0000000000d2', 'Vieja', 'dog', 'found', 'x', 'x', '7', pg_temp.v(0.0), now() - interval '91 days'),
  ('00000000-0000-0000-0000-00000000e006', '00000000-0000-0000-0000-0000000000d2', 'SinEmb', 'dog', 'found', 'x', 'x', '7', null, now()),
  ('00000000-0000-0000-0000-00000000e007', '00000000-0000-0000-0000-0000000000d2', 'Perdida', 'dog', 'lost', 'x', 'x', '7', pg_temp.v(0.0), now());

select results_eq($$
  select name from public.pets p join public.match_candidates(pg_temp.v(0.0), 'found', 'dog', '00000000-0000-0000-0000-0000000000d1', 10) c on c.id = p.id order by c.distance
$$, $$values ('Cerca'), ('Lejos')$$, 'ordena por distancia y excluye propias, otra especie, antiguas, sin embedding y otro estado');

select results_eq($$
  select count(*)::int from public.match_candidates(pg_temp.v(0.0), 'found', 'dog', '00000000-0000-0000-0000-0000000000d1', 10) where id = '00000000-0000-0000-0000-00000000e001'
$$, $$values (0)$$, 'no devuelve mascotas del mismo dueño');

select results_eq($$
  select count(*)::int from public.match_candidates(pg_temp.v(0.0), 'found', 'dog', '00000000-0000-0000-0000-0000000000d1', 10) where id = '00000000-0000-0000-0000-00000000e004'
$$, $$values (0)$$, 'no devuelve otra especie');

select results_eq($$
  select count(*)::int from public.match_candidates(pg_temp.v(0.0), 'found', 'dog', '00000000-0000-0000-0000-0000000000d1', 10) where id = '00000000-0000-0000-0000-00000000e005'
$$, $$values (0)$$, 'no devuelve las de más de 90 días');

select results_eq($$
  select count(*)::int from public.match_candidates(pg_temp.v(0.0), 'found', 'dog', null, 1)
$$, $$values (1)$$, 'devuelve como máximo k');

select results_eq($$
  select (select id from public.match_candidates(pg_temp.v(0.0), 'found', 'dog', '00000000-0000-0000-0000-0000000000d1', 10) order by distance limit 1)
$$, $$values ('00000000-0000-0000-0000-00000000e002'::uuid)$$, 'el más cercano va primero');

-- RLS de matches
insert into public.matches (id, lost_pet_id, found_pet_id, score)
values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e007', '00000000-0000-0000-0000-00000000e001', 90);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select results_eq($$select count(*)::int from public.matches$$, $$values (1)$$, 'el dueño de la encontrada ve el match');
select throws_ok($$update public.matches set score = 1$$, '42501', null, 'no se edita nada más que status');

select * from finish();
rollback;
