begin;
select plan(6);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select ('00000000-0000-0000-0000-0000000000' || v.n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'a' || v.n || '@test.dev', '{"name":"Vecino"}', now(), now()
from (values ('a1'), ('a2'), ('a3'), ('a4'), ('a5'), ('a6')) as v(n);

-- Perdida en el centro de Tarija: -21.5355, -64.7296 (a1 es la dueña)
update public.profiles set home_lat = -21.5283, home_lng = -64.7296, alert_radius_km = 3 where id = '00000000-0000-0000-0000-0000000000a1'; -- dueña, ~0,8 km
update public.profiles set home_lat = -21.5283, home_lng = -64.7296, alert_radius_km = 3 where id = '00000000-0000-0000-0000-0000000000a2'; -- vecino cerca
update public.profiles set home_lat = -21.4455, home_lng = -64.7296, alert_radius_km = 3 where id = '00000000-0000-0000-0000-0000000000a3'; -- ~10 km
update public.profiles set home_lat = -21.5283, home_lng = -64.7296, alerts_enabled = false where id = '00000000-0000-0000-0000-0000000000a4';
update public.profiles set home_lat = null, home_lng = null where id = '00000000-0000-0000-0000-0000000000a5';
update public.profiles set home_lat = -21.5283, home_lng = -64.7296, alert_radius_km = 1 where id = '00000000-0000-0000-0000-0000000000a6'; -- radio 1 km, ~0,8 km

create temp table r as
  select * from public.profiles_within_radius(-21.5355, -64.7296, '00000000-0000-0000-0000-0000000000a1')
  where id::text like '00000000-0000-0000-0000-0000000000a_'; -- ignora a los usuarios de la semilla

select results_eq($$select id from r order by id$$,
  $$values ('00000000-0000-0000-0000-0000000000a2'::uuid), ('00000000-0000-0000-0000-0000000000a6'::uuid)$$,
  'devuelve solo vecinos dentro de su radio, sin dueño, deshabilitados, lejanos ni sin coordenadas');
select ok((select distance_km from r where id = '00000000-0000-0000-0000-0000000000a2') between 0.7 and 0.9, 'distancia ~0,8 km');
select is((select count(*)::int from r where id = '00000000-0000-0000-0000-0000000000a3'), 0, 'uno a ~10 km no aparece');
select is((select count(*)::int from r where id = '00000000-0000-0000-0000-0000000000a4'), 0, 'alerts_enabled=false no aparece');
select is((select count(*)::int from r where id = '00000000-0000-0000-0000-0000000000a1'), 0, 'la dueña no aparece');

set local role authenticated;
select throws_ok($$select * from public.profiles_within_radius(-21.5, -64.7, null)$$, '42501', null,
  'authenticated no puede ejecutar profiles_within_radius');

select * from finish();
rollback;
