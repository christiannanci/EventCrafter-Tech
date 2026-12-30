-- Section 20 du guide : famille F15 et specialites F15-S01..S07 en statut reserved_inactive.
-- Deja en place : lecture masquee (RLS) et blocage des fiches (trigger guard_reserved_category sur public.service).
-- Manquait : aucune demande cliente (lead) ne doit pouvoir etre creee ou rattachee a une categorie reservee, meme par appel direct a l'API.
-- Les administrateurs ne sont PAS exemptes ici : seules les fiches peuvent etre preparees en brouillon, jamais des demandes.
-- Le service_role et l'editeur SQL ne sont pas concernes. Aucune donnee existante n'est modifiee (0 rattachement existant constate en production).

create or replace function public.guard_reserved_lead()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;
  if (new.family_code is not null and exists (
        select 1 from public.service_type t where t.code_service = new.family_code and t.status = 'reserved_inactive'))
     or (new.specialty_code is not null and exists (
        select 1 from public.fonction f where f.code = new.specialty_code and f.status = 'reserved_inactive'))
  then
    raise exception 'Categorie reservee : non disponible pour le moment' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_reserved_lead() from public, anon;

drop trigger if exists trg_guard_reserved_lead on public.lead;
create trigger trg_guard_reserved_lead before insert or update of family_code, specialty_code on public.lead
  for each row execute function public.guard_reserved_lead();
