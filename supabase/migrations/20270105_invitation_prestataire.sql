-- Guide, section 18 (recrutement assisté) : invitation limitee, revocable, sans acces aux autres fiches.
-- Un administrateur cree une invitation (nom de l'entreprise, ville, note privee) et partage le lien /devenir-prestataire?invite=<jeton>.
-- Le visiteur ne voit que le nom et la ville de SON invitation (fonction get_vendor_invitation). Aucun compte, badge, avis ou consentement n'est cree.
-- Le rattachement a un compte existant ou la creation du compte se fait apres accord, par l'administrateur.
-- ADDITIF : une table (RLS activee, reservee a is_admin()) et une fonction de lecture.

create table if not exists public.vendor_invitation (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  business_name text not null check (char_length(business_name) between 2 and 120),
  city text check (city is null or char_length(city) <= 100),
  private_note text check (private_note is null or char_length(private_note) <= 500),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  revoked_at timestamptz,
  accepted_at timestamptz
);
alter table public.vendor_invitation enable row level security;

drop policy if exists vendor_invitation_admin on public.vendor_invitation;
create policy vendor_invitation_admin on public.vendor_invitation
  for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.get_vendor_invitation(p_token text)
returns table (business_name text, city text)
language sql security definer set search_path = public as $$
  select i.business_name, i.city
  from public.vendor_invitation i
  where i.token = p_token and i.revoked_at is null and i.accepted_at is null and i.expires_at > now()
  limit 1;
$$;
revoke all on function public.get_vendor_invitation(text) from public;
grant execute on function public.get_vendor_invitation(text) to anon, authenticated;
