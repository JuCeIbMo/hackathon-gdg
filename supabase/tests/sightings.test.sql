begin;
select plan(6);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd1@test.dev', '{"name":"Dueño"}', now(), now());
insert into public.pets (id, owner_id, name, species, status, description, location_text, contact_phone)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'Luna', 'dog', 'lost', 'x', 'x', '7');

-- service_role (postgres en el test)
insert into public.sightings (pet_id, lat, lng, note)
values ('00000000-0000-0000-0000-0000000000e1', -21.53, -64.73, 'cerca del mercado');

select throws_ok($$
  insert into public.sightings (pet_id, lat, lng, note)
  values ('00000000-0000-0000-0000-0000000000e1', 0, 0, repeat('x', 281))
$$, '23514', null, 'la nota no pasa de 280 caracteres');

set local role anon;
select results_eq($$select count(*)::int from public.sightings$$, $$values (1)$$, 'anon lee avistamientos');
select throws_ok($$
  insert into public.sightings (pet_id, lat, lng) values ('00000000-0000-0000-0000-0000000000e1', 0, 0)
$$, '42501', null, 'anon no inserta');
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

delete from public.pets where id = '00000000-0000-0000-0000-0000000000e1';
select results_eq($$select count(*)::int from public.sightings$$, $$values (0)$$, 'borrar la mascota borra sus avistamientos');

select * from finish();
rollback;
