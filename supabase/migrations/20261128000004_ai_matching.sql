-- Embeddings + matching bidireccional. ai_description ya existe (migración 000002).
create extension if not exists vector with schema extensions;

alter table public.pets add column embedding extensions.vector(768);
create index pets_embedding_hnsw on public.pets using hnsw (embedding extensions.vector_cosine_ops);

-- pet_cards deja de usar pets.*: el vector de embedding NUNCA se expone por la vista.
drop view public.pet_cards;
create view public.pet_cards with (security_invoker = false) as
select pets.id, pets.owner_id, pets.name, pets.species, pets.breed, pets.age, pets.gender, pets.size,
       pets.status, pets.description, pets.location_text, pets.lat, pets.lng, pets.photos,
       pets.contact_phone, pets.contact_phone2, pets.contact_email, pets.instagram, pets.facebook,
       pets.resolution_type, pets.resolved_at, pets.lost_at, pets.created_at, pets.updated_at,
       pets.ai_description,
       coalesce(pr.name, 'Anónimo') as owner_name,
       (pr.verification_status = 'verified') as owner_verified,
       pets.photos[1] as cover_url
from public.pets
join public.profiles pr on pr.id = pets.owner_id;
grant select on public.pet_cards to anon, authenticated;

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  lost_pet_id uuid not null references public.pets (id) on delete cascade,
  found_pet_id uuid references public.pets (id) on delete cascade,
  finder_id uuid references public.profiles (id) on delete set null,
  finder_photo_url text,
  finder_phone text,
  finder_lat double precision,
  finder_lng double precision,
  score int not null check (score between 0 and 100),
  reasons text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (lost_pet_id, found_pet_id)
);
create index matches_lost_idx on public.matches (lost_pet_id);
create index matches_found_idx on public.matches (found_pet_id);
create index matches_finder_idx on public.matches (finder_id);

alter table public.matches enable row level security;
create policy matches_select_involved on public.matches for select to authenticated
  using (
    finder_id = auth.uid()
    or exists (select 1 from public.pets p where p.id = matches.lost_pet_id and p.owner_id = auth.uid())
    or exists (select 1 from public.pets p where p.id = matches.found_pet_id and p.owner_id = auth.uid())
  );
create policy matches_update_lost_owner on public.matches for update to authenticated
  using (exists (select 1 from public.pets p where p.id = matches.lost_pet_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.pets p where p.id = matches.lost_pet_id and p.owner_id = auth.uid()));
-- Inserts solo vía service_role (funciones). El dueño solo puede cambiar el estado.
revoke all on public.matches from anon, authenticated;
grant select on public.matches to authenticated;
grant update (status) on public.matches to authenticated;

create function public.match_candidates(
  query extensions.vector(768), target_status text, target_species text, exclude_owner uuid, k int
) returns table (id uuid, distance double precision)
language sql stable security invoker set search_path = public, extensions
as $$
  select p.id, (p.embedding <=> query)::double precision as distance
  from public.pets p
  where p.status = target_status
    and (target_species is null or p.species = target_species)
    and (exclude_owner is null or p.owner_id <> exclude_owner)
    and p.created_at > now() - interval '90 days'
    and p.embedding is not null
  order by p.embedding <=> query
  limit k
$$;
revoke all on function public.match_candidates(extensions.vector, text, text, uuid, int) from public, anon, authenticated;
grant execute on function public.match_candidates(extensions.vector, text, text, uuid, int) to service_role;
