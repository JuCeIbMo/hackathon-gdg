begin;
select plan(10);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd1@test.dev', '{"name":"Dueño"}', now(), now());
insert into public.pets (id, owner_id, name, species, status, description, location_text, contact_phone)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'Luna', 'dog', 'lost', 'x', 'x', '7');

-- service_role (postgres en el test)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd2@test.dev', '{"name":"Otro"}', now(), now());
insert into public.sightings (id, pet_id, lat, lng, note, reporter_phone, ip_hash)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', -21.53, -64.73, 'cerca del mercado', '70011122', 'abc');

select throws_ok($$
  insert into public.sightings (pet_id, lat, lng, note)
  values ('00000000-0000-0000-0000-0000000000e1', 0, 0, repeat('x', 281))
$$, '23514', null, 'la nota no pasa de 280 caracteres');

set local role anon;
select results_eq($$select count(*)::int from public.sightings$$, $$values (1)$$, 'anon lee avistamientos');
select throws_ok($$
  insert into public.sightings (pet_id, lat, lng) values ('00000000-0000-0000-0000-0000000000e1', 0, 0)
$$, '42501', null, 'anon no inserta');
select throws_ok($$select reporter_phone from public.sightings$$, '42501', null, 'anon no lee reporter_phone');
select throws_ok($$select ip_hash from public.sightings$$, '42501', null, 'anon no lee ip_hash');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select throws_ok($$
  insert into public.sightings (pet_id, lat, lng) values ('00000000-0000-0000-0000-0000000000e1', 0, 0)
$$, '42501', null, 'authenticated no inserta');
select throws_ok($$
  update public.sightings set note = 'hack'
$$, '42501', null, 'authenticated no actualiza');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}', true);
select is(public.sighting_contact('00000000-0000-0000-0000-0000000000f1'), null, 'no dueño: sighting_contact devuelve null');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select is(public.sighting_contact('00000000-0000-0000-0000-0000000000f1'), '70011122', 'dueño: sighting_contact devuelve el teléfono');
reset role;

delete from public.pets where id = '00000000-0000-0000-0000-0000000000e1';
select results_eq($$select count(*)::int from public.sightings$$, $$values (0)$$, 'borrar la mascota borra sus avistamientos');

select * from finish();
rollback;
