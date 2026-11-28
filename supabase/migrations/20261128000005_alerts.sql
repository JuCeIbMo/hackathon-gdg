-- Alerta vecinal por radio (feature C)
alter table public.profiles
  add column home_lat double precision,
  add column home_lng double precision,
  add column alerts_enabled boolean not null default true,
  add column alert_radius_km int not null default 3 check (alert_radius_km in (1, 3, 5));

alter table public.pets add column alerted_at timestamptz;

create function public.profiles_within_radius(lat double precision, lng double precision, exclude uuid)
returns table (id uuid, distance_km double precision)
language sql stable security definer set search_path = public
as $$
  select q.id, q.distance_km from (
    select p.id, public.distance_km(lat, lng, p.home_lat, p.home_lng) as distance_km, p.alert_radius_km
    from public.profiles p
    where p.alerts_enabled
      and p.home_lat is not null and p.home_lng is not null
      and p.id <> exclude
  ) q
  where q.distance_km <= q.alert_radius_km
$$;
revoke all on function public.profiles_within_radius(double precision, double precision, uuid) from public, anon, authenticated;
grant execute on function public.profiles_within_radius(double precision, double precision, uuid) to service_role;
