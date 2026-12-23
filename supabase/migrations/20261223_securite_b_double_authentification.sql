-- LOT B : double authentification (2FA / MFA) pour les administrateurs, appliquee aussi en base.
-- A executer APRES validation. Prerequis : activer "MFA (TOTP)" dans Supabase > Authentication > Sign In / Providers
-- (voir description de la PR). Idempotent.
--
-- Comportement :
--  * Un admin qui a enregistre un facteur 2FA verifie n'a les droits admin en base QUE si sa session est "aal2"
--    (code a 6 chiffres saisi). Un mot de passe vole seul ne suffit donc plus.
--  * Un admin qui n'a pas encore enregistre de 2FA garde l'acces cote base (periode de transition) ; l'interface
--    l'oblige a l'enregistrer avant d'ouvrir le tableau de bord. Une fois les 3 admins enrolles, pour rendre la
--    2FA strictement obligatoire en base, remplacer le corps de public.aal_ok() par :
--        select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';

create or replace function public.aal_ok()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified');
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select exists (select 1 from public.app_user where id = auth.uid()::text and role = 'admin')
     and public.aal_ok();
$$;

create or replace function public.has_staff_access(required_dept text)
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select exists (
    select 1 from public.app_user
    where id = auth.uid()::text
      and role = 'admin'
      and (staff_role is null or staff_role = 'none' or staff_role = required_dept)
  ) and public.aal_ok();
$$;

-- Les politiques qui verifiaient "role = admin" directement (sans passer par is_admin) contournaient la 2FA :
-- on les remplace par is_admin(). Seules les expressions entierement converties sont modifiees ;
-- les autres sont listees dans les messages (NOTICE) pour revue manuelle.
do $$
declare
  p record;
  pat constant text := '\(EXISTS \(\s*SELECT 1\s+FROM\s+(public\.)?app_user u\s+WHERE\s+.*?u\.role = ''admin''::text\)\)\)\)';
  new_q text;
  new_c text;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public' and (qual like '%app_user%' or with_check like '%app_user%')
  loop
    new_q := case when p.qual is null then null else regexp_replace(p.qual, pat, 'is_admin()', 'g') end;
    new_c := case when p.with_check is null then null else regexp_replace(p.with_check, pat, 'is_admin()', 'g') end;
    if (new_q is not null and new_q like '%app_user%') or (new_c is not null and new_c like '%app_user%') then
      raise notice 'A revoir a la main : %.% (%)', p.tablename, p.policyname, coalesce(p.qual, p.with_check);
      continue;
    end if;
    if new_q is not distinct from p.qual and new_c is not distinct from p.with_check then continue; end if;
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if new_q is not null then stmt := stmt || format(' using (%s)', new_q); end if;
    if new_c is not null then stmt := stmt || format(' with check (%s)', new_c); end if;
    execute stmt;
    raise notice 'Politique mise a jour : %.% (%)', p.tablename, p.policyname, p.policyname;
  end loop;
end $$;
