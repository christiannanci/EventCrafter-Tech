-- Lot L : parcours "Ajouter un service" en 4 etapes (tarification, galerie, details, zone a distance).
-- Colonnes facultatives et additives ; aucune donnee existante modifiee. RLS inchangee (memes politiques sur public.service).
-- Le front fonctionne aussi sans cette migration (il retire ces champs si la base ne les a pas encore).
alter table public.service add column if not exists price_max numeric;
alter table public.service add column if not exists price_mode text;
alter table public.service add column if not exists price_unit text;
alter table public.service add column if not exists gallery_urls text[] default '{}';
alter table public.service add column if not exists deposit_note text;
alter table public.service add column if not exists lead_time text;
alter table public.service add column if not exists remote_service boolean default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'service_price_mode_check') then
    alter table public.service add constraint service_price_mode_check check (price_mode is null or price_mode in ('quote','fixed','from','range'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'service_price_unit_check') then
    alter table public.service add constraint service_price_unit_check check (price_unit is null or price_unit in ('event','person','hour','day','item','trip'));
  end if;
end $$;
