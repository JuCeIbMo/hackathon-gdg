-- Usuarios de desarrollo (contraseña: roquito123)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000', v.id::uuid, 'authenticated', 'authenticated', v.email,
       crypt('roquito123', gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', v.name),
       now(), now(), '', '', '', '', '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111', 'duena@roquito.dev', 'Dueña Dev'),
  ('22222222-2222-2222-2222-222222222222', 'vecino@roquito.dev', 'Vecino Dev'),
  ('33333333-3333-3333-3333-333333333333', 'admin@roquito.dev', 'Admin Dev')
) as v(id, email, name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email in ('duena@roquito.dev', 'vecino@roquito.dev', 'admin@roquito.dev');

-- El trigger on_auth_user_created ya creó los perfiles
update public.profiles set verification_status = 'verified'
where email in ('duena@roquito.dev', 'vecino@roquito.dev', 'admin@roquito.dev');

-- Demo de la alerta vecinal: duena y vecino viven en El Molino, a ~0,6 km entre sí, radio de 3 km
update public.profiles set phone = '70012345', home_lat = -21.5350, home_lng = -64.7310, alerts_enabled = true, alert_radius_km = 3
where email = 'duena@roquito.dev';
update public.profiles set phone = '71123456', home_lat = -21.5300, home_lng = -64.7330, alerts_enabled = true, alert_radius_km = 3
where email = 'vecino@roquito.dev';

-- Publicaciones de ejemplo (fotos de dog.ceo, barrios reales de Tarija)
insert into public.pets
  (owner_id, name, species, breed, age, gender, size, status, description, location_text,
   lat, lng, photos, contact_phone, lost_at, created_at)
values
  ('11111111-1111-1111-1111-111111111111', 'Lucy', 'dog', 'Labrador', '3 años', 'female', 'large', 'lost',
   'Labrador color crema, collar rojo con una medalla. Muy cariñosa, responde a su nombre. Se escapó del patio.',
   'El Molino, cerca de la plazuela', -21.5290, -64.7350,
   array['https://images.dog.ceo/breeds/labrador/lucy.jpg'], '70012345', now() - interval '1 day', now() - interval '1 day'),
  ('22222222-2222-2222-2222-222222222222', 'Toby', 'dog', 'Beagle', '2 años', 'male', 'medium', 'found',
   'Lo encontramos deambulando, sin collar. Está sano y juguetón. Lo cuidamos mientras aparece su familia.',
   'San Roque, frente a la iglesia', -21.5405, -64.7270,
   array['https://images.dog.ceo/breeds/beagle/n02088364_14968.jpg'], '71123456', null, now() - interval '5 hours'),
  ('11111111-1111-1111-1111-111111111111', 'Nieve', 'dog', 'Husky', '1 año', 'female', 'large', 'adoption',
   'Cachorra husky muy activa, vacunada y desparasitada. Busca una familia con espacio para correr.',
   'Mercado Campesino', -21.5330, -64.7390,
   array['https://images.dog.ceo/breeds/husky/n02110185_58.jpg'], '70012345', null, now() - interval '3 days'),
  ('22222222-2222-2222-2222-222222222222', 'Mochi', 'dog', 'Pug', '4 años', 'male', 'small', 'lost',
   'Pug beige con la cara oscura, con arnés azul. Es tímido; si lo ves, háblale despacio.',
   'Las Panosas, cerca del parque', -21.5470, -64.7180,
   array['https://images.dog.ceo/breeds/pug/n02110958_12350.jpg'], '71123456', now() - interval '2 days', now() - interval '2 days'),
  ('11111111-1111-1111-1111-111111111111', 'Manchas', 'cat', null, '6 meses', 'unknown', 'small', 'adoption',
   'Gatito blanco con manchas negras, ya come solo y usa su arenero. Se entrega con compromiso de cuidado.',
   'El Molino', -21.5310, -64.7330,
   '{}', '70012345', null, now() - interval '6 hours');

-- Cuentas para jurados (contraseña: roquito123), verificadas
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v.email,
       crypt('roquito123', gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', v.name),
       now(), now(), '', '', '', '', '', '', '', ''
from (values
  ('jurado1@roquito.dev', 'Jurado 1'), ('jurado2@roquito.dev', 'Jurado 2'), ('jurado3@roquito.dev', 'Jurado 3'),
  ('jurado4@roquito.dev', 'Jurado 4'), ('jurado5@roquito.dev', 'Jurado 5')
) as v(email, name)
where not exists (select 1 from auth.users u where u.email = v.email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like 'jurado_@roquito.dev'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

update public.profiles set verification_status = 'verified', phone = '7' || lpad((7000000 + right(split_part(email, '@', 1), 1)::int)::text, 7, '0'),
  home_lat = -21.5340, home_lng = -64.7320, alerts_enabled = true, alert_radius_km = 3
where email like 'jurado_@roquito.dev';
