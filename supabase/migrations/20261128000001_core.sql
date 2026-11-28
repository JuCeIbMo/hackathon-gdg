-- Roquito: esquema base, RLS y storage

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text,
  email text,
  phone text,
  city text default 'Tarija',
  verification_status text not null default 'none'
    check (verification_status in ('none', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  species text not null check (species in ('dog', 'cat', 'other')),
  breed text,
  age text,
  gender text check (gender in ('male', 'female', 'unknown')),
  size text check (size in ('small', 'medium', 'large')),
  status text not null check (status in ('adoption', 'lost', 'found', 'resolved')),
  description text not null,
  location_text text not null,
  lat double precision,
  lng double precision,
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  contact_phone text not null,
  contact_phone2 text,
  contact_email text,
  instagram text,
  facebook text,
  resolution_type text check (resolution_type in ('reunited_roquito', 'reunited_other', 'adopted', 'other')),
  resolved_at timestamptz,
  lost_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pets_owner_idx on public.pets (owner_id);
create index pets_status_idx on public.pets (status);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  pet_id uuid not null references public.pets (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, pet_id)
);

-- Haversine (km)
create function public.distance_km(lat1 double precision, lng1 double precision,
                                   lat2 double precision, lng2 double precision)
returns double precision
language sql immutable parallel safe
as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- updated_at
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger pets_touch_updated_at before update on public.pets
  for each row execute function public.touch_updated_at();

-- Un usuario no puede cambiar su propio verification_status.
-- Solo roles internos (postgres, service_role, supabase_admin) pueden hacerlo.
create function public.protect_verification_status() returns trigger
language plpgsql as $$
begin
  if new.verification_status is distinct from old.verification_status
     and current_user in ('authenticated', 'anon') then
    raise exception 'No puedes cambiar tu estado de verificación'
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect_verification before update on public.profiles
  for each row execute function public.protect_verification_status();

-- Perfil automático al registrarse
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, new.raw_user_meta_data ->> 'name', new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.pets enable row level security;
alter table public.favorites enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy pets_select_all on public.pets
  for select to anon, authenticated using (true);
create policy pets_insert_verified on public.pets
  for insert to authenticated with check (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.verification_status = 'verified'));
create policy pets_update_verified on public.pets
  for update to authenticated
  using (owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.verification_status = 'verified'))
  with check (owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.verification_status = 'verified'));
create policy pets_delete_verified on public.pets
  for delete to authenticated using (
    owner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.verification_status = 'verified'));

create policy favorites_own on public.favorites
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Vista pública: solo nombre del dueño y si está verificado (sin phone/email)
create view public.pet_cards with (security_invoker = false) as
select pets.*,
       coalesce(pr.name, 'Anónimo') as owner_name,
       (pr.verification_status = 'verified') as owner_verified,
       pets.photos[1] as cover_url
from public.pets
join public.profiles pr on pr.id = pets.owner_id;
grant select on public.pet_cards to anon, authenticated;

-- Storage
insert into storage.buckets (id, name, public)
values ('pet-photos', 'pet-photos', true)
on conflict (id) do nothing;

create policy pet_photos_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'pet-photos');
create policy pet_photos_insert_own on storage.objects
  for insert to authenticated with check (
    bucket_id = 'pet-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy pet_photos_update_own on storage.objects
  for update to authenticated using (
    bucket_id = 'pet-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy pet_photos_delete_own on storage.objects
  for delete to authenticated using (
    bucket_id = 'pet-photos' and (storage.foldername(name))[1] = auth.uid()::text);
