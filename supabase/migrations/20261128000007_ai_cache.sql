-- Caché de descripciones de IA por SHA-256 de la imagen. Solo service_role (RLS sin políticas).
create table public.ai_cache (
  image_sha256 text primary key,
  description jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.ai_cache enable row level security;
revoke all on public.ai_cache from anon, authenticated;
