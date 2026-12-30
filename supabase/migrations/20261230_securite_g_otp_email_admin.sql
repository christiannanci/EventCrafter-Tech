-- LOT G : verification en deux etapes des administrateurs par code a 6 chiffres recu par e-mail
-- (remplace le TOTP / QR code du lot B). A executer APRES validation. Idempotent.
--
-- Principe : apres le mot de passe, l'API serveur (api/admin-otp.js) envoie un code a l'e-mail du compte,
-- le verifie, puis enregistre l'identifiant de SESSION dans admin_otp_session. La base ne reconnait un admin
-- que si sa session figure dans cette table : un mot de passe vole seul ne suffit pas.
--
-- Periode de transition : tant que admin_otp_config.enforce = false, la base ne bloque pas les admins
-- (l'interface, elle, demande deja le code). Quand la reception du code est confirmee, passer a true :
--     update public.admin_otp_config set enforce = true;

create table if not exists public.admin_otp_config (
  id int primary key default 1 check (id = 1),
  enforce boolean not null default false
);
insert into public.admin_otp_config (id) values (1) on conflict do nothing;

-- Code en attente d'un admin (hache cote serveur, jamais lisible par le navigateur).
create table if not exists public.admin_email_otp (
  user_id uuid primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  sent_at timestamptz not null default now()
);

-- Sessions admin ayant saisi le bon code.
create table if not exists public.admin_otp_session (
  session_id uuid primary key,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  verified_at timestamptz not null default now()
);

alter table public.admin_otp_config enable row level security;
alter table public.admin_email_otp enable row level security;
alter table public.admin_otp_session enable row level security;
-- Aucune politique : seuls le service_role (API serveur) et les fonctions SECURITY DEFINER y accedent.
revoke all on public.admin_otp_config, public.admin_email_otp, public.admin_otp_session from anon, authenticated;

-- Session courante verifiee par code e-mail, depuis moins de p_seconds secondes (12 h par defaut).
create or replace function public.admin_otp_verified(p_seconds int default 43200)
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select exists (
    select 1 from public.admin_otp_session s
    where s.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and s.user_id = auth.uid()
      and s.verified_at > now() - make_interval(secs => least(greatest(p_seconds, 1), 43200))
  );
$$;
revoke execute on function public.admin_otp_verified(int) from public, anon;
grant execute on function public.admin_otp_verified(int) to authenticated, service_role;

create or replace function public.aal_ok()
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select not coalesce((select enforce from public.admin_otp_config where id = 1), true)
      or public.admin_otp_verified();
$$;

-- Re-confirmation pour les actions a risque : meme fonction qu'au lot D, maintenant basee sur le code e-mail.
create or replace function public.mfa_recent(p_seconds int)
returns boolean language sql stable security definer set search_path = public, auth, pg_temp as $$
  select public.admin_otp_verified(p_seconds);
$$;

create or replace function public.guard_admin_step_up()
returns trigger language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare col text;
begin
  if auth.uid() is null or not public.is_admin() then return new; end if;
  if not coalesce((select enforce from public.admin_otp_config where id = 1), true) then return new; end if; -- transition
  col := case tg_table_name when 'provider_payout' then 'transaction_status' else 'status' end;
  if to_jsonb(new) -> col is not distinct from to_jsonb(old) -> col then return new; end if;
  if not public.mfa_recent(900) then
    raise exception 'Confirmez votre code recu par e-mail (moins de 15 minutes) pour cette action' using errcode = '42501';
  end if;
  return new;
end $$;
