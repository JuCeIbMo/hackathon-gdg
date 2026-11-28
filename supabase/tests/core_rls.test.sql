begin;
select plan(13);

-- Usuarios de prueba (el trigger on_auth_user_created crea los perfiles)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'verified_user@test.dev', '{"name":"Verificada"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'unverified_user@test.dev', '{"name":"Sin verificar"}', now(), now());

update public.profiles set verification_status = 'verified'
 where id = '00000000-0000-0000-0000-0000000000a1';

-- Verificado: inserta su mascota
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.pets (owner_id, name, species, status, description, location_text, contact_phone)
  values ('00000000-0000-0000-0000-0000000000a1', 'Luna', 'dog', 'lost', 'Perra café', 'Centro', '70000000')
$$, 'verificado inserta su mascota');

select throws_ok($$
  insert into public.pets (owner_id, name, species, status, description, location_text, contact_phone)
  values ('00000000-0000-0000-0000-0000000000b2', 'Ajena', 'dog', 'lost', 'x', 'x', '7')
$$, '42501', null, 'verificado no inserta con owner_id ajeno');

select throws_ok($$
  update public.profiles set verification_status = 'none'
   where id = '00000000-0000-0000-0000-0000000000a1'
$$, '42501', null, 'el usuario no cambia su verification_status');

select lives_ok($$
  update public.profiles set phone = '71111111'
   where id = '00000000-0000-0000-0000-0000000000a1'
$$, 'el usuario edita su teléfono');

select lives_ok($$
  insert into public.favorites (user_id, pet_id)
  select '00000000-0000-0000-0000-0000000000a1', id from public.pets limit 1
$$, 'el usuario guarda un favorito');

-- No verificado
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);

select throws_ok($$
  insert into public.pets (owner_id, name, species, status, description, location_text, contact_phone)
  values ('00000000-0000-0000-0000-0000000000b2', 'Fido', 'dog', 'lost', 'x', 'x', '7')
$$, '42501', null, 'no verificado no inserta (row-level security)');

select is_empty($$
  select * from public.favorites where user_id = '00000000-0000-0000-0000-0000000000a1'
$$, 'no verificado no ve favoritos ajenos');

select is_empty($$
  select * from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'
$$, 'no verificado no lee el perfil (phone/email) de otro usuario');

-- Anónimo
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is_empty($$ select * from public.profiles $$, 'anon no lee profiles');

select cmp_ok((select count(*) from public.pet_cards), '>', 0::bigint, 'anon ve pet_cards');

select is((select count(*)::int from information_schema.columns
            where table_schema='public' and table_name='pet_cards'
              and column_name in ('phone','email')), 0, 'pet_cards no expone phone/email del perfil');

-- distance_km
select results_eq($$ select public.distance_km(-21.5355,-64.7296,-21.5355,-64.7296) $$,
  $$ values (0::double precision) $$, 'distancia 0');
select results_eq($$ select round(public.distance_km(-21.5355,-64.7296,-21.5445,-64.7296))::int $$,
  $$ values (1) $$, 'distancia ~1 km');

select * from finish();
rollback;
