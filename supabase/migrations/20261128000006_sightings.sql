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
grant select on public.sightings to anon, authenticated;

alter publication supabase_realtime add table public.sightings;
