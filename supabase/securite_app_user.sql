-- PROPOSITION (NE PAS EXECUTER sans validation) : empeche un utilisateur de se donner des droits.
-- Contexte : le site lit le role dans la table public.app_user et cree lui-meme la ligne a la 1re connexion
-- (src/api/apiClient.js). Sans garde-fou en base, un utilisateur pourrait s'inscrire ou se modifier avec role='admin'.
-- Ce declencheur est tolerant : il ignore les colonnes qui n'existent pas.

create or replace function public.protect_app_user_privileges()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  caller uuid := auth.uid();
  caller_is_admin boolean := false;
  col text;
begin
  -- Appels internes (SQL editor, service_role, cron) : autorises.
  if caller is null then return new; end if;

  select exists (select 1 from public.app_user where id = caller and role = 'admin') into caller_is_admin;
  if caller_is_admin then return new; end if;

  if tg_op = 'INSERT' then
    new := jsonb_populate_record(new, jsonb_build_object('role', 'user', 'staff_role', 'none'));
    return new;
  end if;

  foreach col in array array['role','staff_role','wallet_balance','verification_status','is_verified','membership_type','is_suspended']
  loop
    if to_jsonb(new) -> col is distinct from to_jsonb(old) -> col then
      raise exception 'Modification du champ % non autorisee', col using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists trg_protect_app_user on public.app_user;
create trigger trg_protect_app_user before insert or update on public.app_user
for each row execute function public.protect_app_user_privileges();

-- ATTENTION : si votre application met legitimement a jour l'un de ces champs depuis le navigateur
-- (ex. verification_status par le prestataire), retirez-le de la liste avant execution.

-- Stockage : limiter les formats et la taille du bucket "uploads" (60 Mo).
update storage.buckets
set file_size_limit = 62914560,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','application/pdf','video/mp4','video/webm','video/quicktime']
where id = 'uploads';
