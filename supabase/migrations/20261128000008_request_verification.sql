-- El usuario solicita verificación. El trigger protect_verification_status solo
-- bloquea a los roles 'authenticated' y 'anon'; esta función corre como su
-- dueño (security definer), así que pasa el trigger sin debilitarlo para
-- UPDATE directos.
create function public.request_verification() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  update public.profiles
     set verification_status = 'pending'
   where id = auth.uid() and verification_status in ('none', 'rejected');
end $$;

revoke all on function public.request_verification() from public, anon;
grant execute on function public.request_verification() to authenticated;
