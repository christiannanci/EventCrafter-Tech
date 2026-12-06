-- Lots 5 et 6 : annulations, client absent, echantillon, codes par jour, 3 photos minimum.
-- A executer dans l'editeur SQL de Supabase AVANT de fusionner la demande de fusion.
-- Ajoute 2 tables, 2 fonctions, 2 colonnes (service_code) ; ne supprime aucune donnee. RLS activee partout.
-- Les identifiants de reservation sont de type texte dans cette base ; app_user.role = 'admin' pour l'administrateur.

-- ============ Annulations et client absent ============
create table if not exists public.booking_cancellation (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid,
  created_by text,
  booking_id text not null,
  contract_id text,
  kind text not null check (kind in ('client_cancel','provider_cancel','onsite_absent','sample_refused','code_refused')),
  actor_id text not null,
  client_id text,
  provider_id text,
  total numeric not null default 0,
  paid numeric not null default 0,
  advance numeric not null default 0,
  share numeric,
  retained numeric not null default 0,
  refund numeric not null default 0,
  commission numeric not null default 0,
  rule_key text,
  reason text,
  proof_urls jsonb not null default '[]'::jsonb,
  status text not null default 'pending_admin'
    check (status in ('pending_admin','pending_contest','contested','approved','rejected','settled')),
  contest_deadline timestamptz,
  contest_note text,
  contested_at timestamptz,
  admin_note text,
  advance_refund_due boolean not null default false,
  advance_refunded boolean not null default false,
  settled_at timestamptz,
  created_date timestamptz not null default now()
);
create index if not exists booking_cancellation_booking_idx on public.booking_cancellation (booking_id);
alter table public.booking_cancellation enable row level security;

drop policy if exists bc_select on public.booking_cancellation;
create policy bc_select on public.booking_cancellation for select to authenticated
  using (client_id = auth.uid()::text or provider_id = auth.uid()::text
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

drop policy if exists bc_insert on public.booking_cancellation;
create policy bc_insert on public.booking_cancellation for insert to authenticated
  with check (
    actor_id = auth.uid()::text
    and exists (
      select 1 from public.booking b
      where b.id = booking_id
        and ( (kind in ('provider_cancel','onsite_absent','code_refused') and b.planner_id::text = auth.uid()::text)
           or (kind in ('client_cancel','sample_refused') and b.created_by_id::text = auth.uid()::text) )
    )
  );

-- Seul l'administrateur modifie une annulation (decision, avance remboursee, reglement).
drop policy if exists bc_update_admin on public.booking_cancellation;
create policy bc_update_admin on public.booking_cancellation for update to authenticated
  using (exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'))
  with check (exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));
revoke update on public.booking_cancellation from authenticated;
grant update (status, admin_note, advance_refund_due, advance_refunded, settled_at) on public.booking_cancellation to authenticated;

-- Contestation du client "client absent" : sous 24 h, avec preuves.
create or replace function public.contest_cancellation(p_id uuid, p_note text, p_proof text default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.booking_cancellation
     set status = 'contested', contest_note = p_note, contested_at = now(),
         proof_urls = case when p_proof is null then proof_urls else proof_urls || to_jsonb(p_proof) end
   where id = p_id and client_id = auth.uid()::text and status = 'pending_contest'
     and contest_deadline is not null and now() < contest_deadline;
  return found;
end;
$$;
revoke all on function public.contest_cancellation(uuid, text, text) from public;
grant execute on function public.contest_cancellation(uuid, text, text) to authenticated;

-- ============ Echantillon / degustation (avant le contrat) ============
create table if not exists public.booking_sample (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid,
  created_by text,
  booking_id text not null unique,
  provider_id text not null,
  client_id text,
  kind text,
  price numeric not null default 0,
  description text,
  status text not null default 'proposed'
    check (status in ('proposed','accepted','paid','done','validated','refused')),
  photos jsonb not null default '[]'::jsonb,
  created_date timestamptz not null default now()
);
alter table public.booking_sample enable row level security;

drop policy if exists bs_select on public.booking_sample;
create policy bs_select on public.booking_sample for select to authenticated
  using (provider_id = auth.uid()::text or client_id = auth.uid()::text
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

drop policy if exists bs_insert on public.booking_sample;
create policy bs_insert on public.booking_sample for insert to authenticated
  with check (provider_id = auth.uid()::text
              and exists (select 1 from public.booking b where b.id = booking_id and b.planner_id::text = auth.uid()::text));

drop policy if exists bs_update on public.booking_sample;
create policy bs_update on public.booking_sample for update to authenticated
  using (provider_id = auth.uid()::text or client_id = auth.uid()::text
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'))
  with check (provider_id = auth.uid()::text or client_id = auth.uid()::text
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

-- ============ Codes du jour J : un code par jour ============
alter table public.service_code add column if not exists day int not null default 1;
alter table public.service_code add column if not exists verified_at timestamptz;
alter table public.service_code drop constraint if exists service_code_pkey;
alter table public.service_code add primary key (id);
alter table public.service_code drop constraint if exists service_code_booking_day_key;
alter table public.service_code add constraint service_code_booking_day_key unique (booking_id, day);

-- Verification : check-in fait, 3 photos minimum, code correct. Le proof n'est valide que quand TOUS les codes sont verifies.
create or replace function public.verify_service_code(p_booking text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare ok_id uuid; photos_n int; remaining int;
begin
  if not exists (select 1 from public.booking b where b.id = p_booking and b.planner_id::text = auth.uid()::text) then
    return false;
  end if;
  select coalesce(jsonb_array_length(photos), 0) into photos_n
    from public.service_proof where booking_id = p_booking and checkin_at is not null;
  if photos_n is null or photos_n < 3 then
    return false;
  end if;
  if exists (select 1 from public.service_proof sp where sp.booking_id = p_booking and sp.code_attempts >= 5) then
    return false;
  end if;
  select sc.id into ok_id from public.service_code sc
   where sc.booking_id = p_booking and sc.code = p_code and sc.verified_at is null
   order by sc.day limit 1;
  if ok_id is not null then
    update public.service_code set verified_at = now() where id = ok_id;
    select count(*) into remaining from public.service_code where booking_id = p_booking and verified_at is null;
    if remaining = 0 then
      update public.service_proof set code_verified_at = now() where booking_id = p_booking and code_verified_at is null;
    end if;
    return true;
  end if;
  update public.service_proof set code_attempts = code_attempts + 1 where booking_id = p_booking and code_verified_at is null;
  return false;
end;
$$;
revoke all on function public.verify_service_code(text, text) from public;
grant execute on function public.verify_service_code(text, text) to authenticated;

-- Nombre de codes verifies / total, visible par le prestataire sans reveler les codes.
create or replace function public.service_code_progress(p_booking text)
returns table(total int, verified int)
language sql
security definer
set search_path = public
as $$
  select count(*)::int, count(verified_at)::int from public.service_code sc
   where sc.booking_id = p_booking
     and exists (select 1 from public.booking b where b.id = p_booking and (b.planner_id::text = auth.uid()::text or b.created_by_id::text = auth.uid()::text));
$$;
revoke all on function public.service_code_progress(text) from public;
grant execute on function public.service_code_progress(text) to authenticated;
