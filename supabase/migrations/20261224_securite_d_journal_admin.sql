-- LOT D : journal non modifiable des actions admin + re-confirmation 2FA recente pour les actions critiques.
-- A executer APRES validation (jamais automatiquement). Idempotent.
-- Le service_role, le SQL editor et pg_cron (auth.uid() null) ne sont jamais journalises ni bloques.

-- ---------------------------------------------------------------------------
-- D1. Journal : qui, quoi, quand, depuis quelle IP. Lisible par l'admin seul, jamais modifiable.
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  admin_id    text,
  admin_email text,
  action      text not null,
  table_name  text,
  row_id      text,
  details     jsonb,
  ip          text,
  critical    boolean not null default false,
  alerted     boolean not null default false
);
create index if not exists admin_audit_log_pending_idx on public.admin_audit_log (id) where critical and not alerted;

alter table public.admin_audit_log enable row level security;
drop policy if exists audit_read_admin on public.admin_audit_log;
create policy audit_read_admin on public.admin_audit_log for select to authenticated using (public.is_admin());
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

-- Seul le serveur peut passer "alerted" de false a true ; tout le reste est interdit, pour tout le monde.
create or replace function public.audit_log_immutable()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE'
     and old.alerted = false and new.alerted = true
     and (to_jsonb(new) - 'alerted') = (to_jsonb(old) - 'alerted') then
    return new;
  end if;
  raise exception 'Le journal admin est non modifiable' using errcode = '42501';
end $$;
drop trigger if exists trg_audit_log_immutable on public.admin_audit_log;
create trigger trg_audit_log_immutable before update or delete on public.admin_audit_log
for each row execute function public.audit_log_immutable();

create or replace function public._audit_ip()
returns text language plpgsql stable as $$
declare h text;
begin
  h := current_setting('request.headers', true);
  if h is null or h = '' then return null; end if;
  return nullif(trim(split_part(coalesce((h::json) ->> 'x-forwarded-for', ''), ',', 1)), '');
exception when others then return null;
end $$;

-- ---------------------------------------------------------------------------
-- D2. Journalisation automatique des tables sensibles (uniquement quand l'auteur est un admin).
-- ---------------------------------------------------------------------------
create or replace function public.log_admin_action()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  o jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  watch text[];
  k text;
  changed jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not public.is_admin() then return null; end if;

  watch := case tg_table_name
    when 'payment_proof'   then array['status']
    when 'provider_payout' then array['transaction_status','amount']
    when 'client_refund'   then array['status']
    when 'transaction'     then array['status']
    when 'app_user'        then array['role','staff_role']
    when 'vendor_profile'  then array['verification_status','account_suspended','plan','subscription_status','account_balance']
  end;

  if tg_op = 'UPDATE' then
    foreach k in array watch loop
      if r -> k is distinct from o -> k then
        changed := changed || jsonb_build_object(k, jsonb_build_object('avant', o -> k, 'apres', r -> k));
      end if;
    end loop;
    if changed = '{}'::jsonb then return null; end if;
  else
    changed := jsonb_build_object('id', coalesce(r ->> 'id', o ->> 'id'), 'statut', coalesce(r ->> 'status', o ->> 'status', r ->> 'transaction_status', o ->> 'transaction_status'));
    if tg_table_name in ('app_user','vendor_profile') and tg_op = 'INSERT' then return null; end if;
  end if;

  insert into public.admin_audit_log (admin_id, admin_email, action, table_name, row_id, details, ip, critical)
  values (auth.uid()::text, auth.jwt() ->> 'email', lower(tg_op), tg_table_name, coalesce(r ->> 'id', o ->> 'id'), changed, public._audit_ip(), true);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['payment_proof','provider_payout','client_refund','transaction','app_user','vendor_profile'] loop
    execute format('drop trigger if exists trg_log_admin_action on public.%I', t);
    execute format('create trigger trg_log_admin_action after insert or update or delete on public.%I for each row execute function public.log_admin_action()', t);
  end loop;
end $$;

-- Evenements ecrits par l'application (connexion admin, re-confirmation 2FA).
create or replace function public.log_admin_event(p_action text, p_details jsonb default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Reserve a l''administration' using errcode = '42501'; end if;
  if p_action not in ('connexion_admin','step_up') then raise exception 'Action inconnue' using errcode = '22023'; end if;
  insert into public.admin_audit_log (admin_id, admin_email, action, details, ip, critical)
  values (auth.uid()::text, auth.jwt() ->> 'email', p_action, p_details, public._audit_ip(), p_action = 'connexion_admin');
end $$;
revoke execute on function public.log_admin_event(text, jsonb) from public, anon;
grant execute on function public.log_admin_event(text, jsonb) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- D3. Re-confirmation 2FA : valider/refuser une preuve, approuver un versement ou un remboursement
--     exige un code TOTP saisi il y a moins de 15 minutes (horodatage "amr" du jeton de session).
--     Un admin sans facteur 2FA (periode de transition) n'est pas concerne.
-- ---------------------------------------------------------------------------
create or replace function public.mfa_recent(p_seconds int)
returns boolean language sql stable as $$
  select coalesce((
    select max((e ->> 'timestamp')::bigint)
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) e
    where e ->> 'method' = 'totp'
  ), 0) > extract(epoch from now())::bigint - p_seconds;
$$;

create or replace function public.guard_admin_step_up()
returns trigger language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare col text;
begin
  if auth.uid() is null or not public.is_admin() then return new; end if;
  if not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then return new; end if;
  -- Seul un changement de statut est une action a risque (les autres champs restent modifiables).
  col := case tg_table_name when 'provider_payout' then 'transaction_status' else 'status' end;
  if to_jsonb(new) -> col is not distinct from to_jsonb(old) -> col then return new; end if;
  if not public.mfa_recent(900) then
    raise exception 'Confirmez votre code 2FA (moins de 15 minutes) pour cette action' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_admin_step_up on public.payment_proof;
create trigger trg_guard_admin_step_up before update on public.payment_proof for each row execute function public.guard_admin_step_up();
drop trigger if exists trg_guard_admin_step_up on public.provider_payout;
create trigger trg_guard_admin_step_up before update on public.provider_payout for each row execute function public.guard_admin_step_up();
drop trigger if exists trg_guard_admin_step_up on public.client_refund;
create trigger trg_guard_admin_step_up before update on public.client_refund for each row execute function public.guard_admin_step_up();
