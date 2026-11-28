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
