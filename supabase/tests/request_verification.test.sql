begin;
select plan(5);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'req_none@test.dev', '{"name":"Nueva"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'req_ver@test.dev', '{"name":"Verificada"}', now(), now());
update public.profiles set verification_status = 'verified'
 where id = '00000000-0000-0000-0000-0000000000c2';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);

select lives_ok($$ select public.request_verification() $$, 'el usuario solicita verificación');
select is((select verification_status::text from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'),
  'pending', 'queda en pending');
select throws_ok($$
  update public.profiles set verification_status = 'verified'
   where id = '00000000-0000-0000-0000-0000000000c1'
$$, '42501', null, 'UPDATE directo de verification_status sigue bloqueado');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
select lives_ok($$ select public.request_verification() $$, 'verificado llama sin error');
select is((select verification_status::text from public.profiles where id = '00000000-0000-0000-0000-0000000000c2'),
  'verified', 'verified no pasa a pending');

select * from finish();
rollback;
