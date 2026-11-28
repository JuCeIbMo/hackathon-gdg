-- Descriptor de IA (jsonb) en publicaciones. Task 11 NO debe volver a agregar esta columna.
alter table public.pets add column ai_description jsonb;

-- pet_cards se definió como pets.*; hay que recrearla para que tome la columna nueva.
drop view public.pet_cards;
create view public.pet_cards with (security_invoker = false) as
select pets.*,
       coalesce(pr.name, 'Anónimo') as owner_name,
       (pr.verification_status = 'verified') as owner_verified,
       pets.photos[1] as cover_url
from public.pets
join public.profiles pr on pr.id = pets.owner_id;
grant select on public.pet_cards to anon, authenticated;
