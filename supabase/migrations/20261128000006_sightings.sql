-- Avistamientos ("Lo vi aquí"): lectura pública, escritura solo vía service_role (función report-sighting).
create table public.sightings (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reporter_name text,
  reporter_phone text,
  photo_url text,
  lat double precision not null,
  lng double precision not null,
  note text check (char_length(note) <= 280),
  seen_at timestamptz not null default now(),
  ai_confidence int check (ai_confidence between 0 and 100),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index sightings_pet_seen_idx on public.sightings (pet_id, seen_at);
create index sightings_ip_created_idx on public.sightings (ip_hash, created_at);

alter table public.sightings enable row level security;
create policy sightings_select_all on public.sightings for select to anon, authenticated using (true);
-- Sin policy de insert/update/delete: solo service_role (salta RLS).
revoke all on public.sightings from anon, authenticated;
-- Columnas públicas: reporter_phone e ip_hash quedan fuera.
grant select (id, pet_id, reporter_id, reporter_name, photo_url, lat, lng, note, seen_at, ai_confidence, created_at)
  on public.sightings to anon, authenticated;

-- El teléfono solo lo ve el dueño de la mascota.
create function public.sighting_contact(sighting_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select s.reporter_phone
  from public.sightings s join public.pets p on p.id = s.pet_id
  where s.id = sighting_id and p.owner_id = auth.uid()
$$;
revoke all on function public.sighting_contact(uuid) from public, anon;
grant execute on function public.sighting_contact(uuid) to authenticated;

alter publication supabase_realtime add table public.sightings;
