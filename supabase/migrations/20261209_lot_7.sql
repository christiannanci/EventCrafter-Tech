-- Lot 7 : avance sur litige gagne, solde non paye J-3, force majeure, exception photos, parametres, avis reserves aux reservations terminees.
-- A executer dans l'editeur SQL de Supabase AVANT de fusionner. Ne supprime aucune donnee.

-- ============ Annulations : nouveaux types ============
do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.booking_cancellation'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%kind%'
  loop
    execute format('alter table public.booking_cancellation drop constraint %I', r.conname);
  end loop;
end $$;
alter table public.booking_cancellation add constraint booking_cancellation_kind_check
  check (kind in ('client_cancel','provider_cancel','onsite_absent','sample_refused','code_refused','balance_unpaid','force_majeure','dispute_client_win'));

alter table public.booking_cancellation add column if not exists resolution text;
alter table public.booking_cancellation add column if not exists new_date timestamptz;
alter table public.booking_cancellation add column if not exists advance_recovered numeric not null default 0;
grant update (resolution, new_date, advance_recovered) on public.booking_cancellation to authenticated;

drop policy if exists bc_insert on public.booking_cancellation;
create policy bc_insert on public.booking_cancellation for insert to authenticated
  with check (
    actor_id = auth.uid()::text
    and exists (
      select 1 from public.booking b
      where b.id = booking_id
        and ( (kind in ('provider_cancel','onsite_absent','code_refused','balance_unpaid') and b.planner_id::text = auth.uid()::text)
           or (kind in ('client_cancel','sample_refused') and b.created_by_id::text = auth.uid()::text)
           or (kind = 'force_majeure' and (b.planner_id::text = auth.uid()::text or b.created_by_id::text = auth.uid()::text)) )
    )
  );

-- L'administrateur peut creer une ligne (ex. avance a recuperer apres un litige gagne par le client).
drop policy if exists bc_insert_admin on public.booking_cancellation;
create policy bc_insert_admin on public.booking_cancellation for insert to authenticated
  with check (exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

-- ============ Preuves : exception au minimum de 3 photos ============
alter table public.service_proof add column if not exists photo_exception text;
alter table public.service_proof add column if not exists photo_exception_reason text;

create or replace function public.request_photo_exception(p_booking text, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.service_proof
     set photo_exception = 'requested', photo_exception_reason = p_reason
   where booking_id = p_booking and provider_id::text = auth.uid()::text
     and code_verified_at is null and photo_exception is distinct from 'approved';
  return found;
end;
$$;
revoke all on function public.request_photo_exception(text, text) from public;
grant execute on function public.request_photo_exception(text, text) to authenticated;

create or replace function public.decide_photo_exception(p_booking text, p_approve boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin') then
    return false;
  end if;
  update public.service_proof set photo_exception = case when p_approve then 'approved' else 'rejected' end
   where booking_id = p_booking;
  return found;
end;
$$;
revoke all on function public.decide_photo_exception(text, boolean) from public;
grant execute on function public.decide_photo_exception(text, boolean) to authenticated;

-- Verification du code : 3 photos minimum, 1 seule si l'administrateur a accorde l'exception.
create or replace function public.verify_service_code(p_booking text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare ok_id uuid; photos_n int; exc text; remaining int;
begin
  if not exists (select 1 from public.booking b where b.id = p_booking and b.planner_id::text = auth.uid()::text) then
    return false;
  end if;
  select coalesce(jsonb_array_length(photos), 0), photo_exception into photos_n, exc
    from public.service_proof where booking_id = p_booking and checkin_at is not null;
  if photos_n is null or photos_n < (case when exc = 'approved' then 1 else 3 end) then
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

-- ============ Parametres modifiables par l'administrateur (ex. frais de retrait) ============
create table if not exists public.platform_setting (
  id uuid primary key default gen_random_uuid(),
  created_by_id uuid,
  created_by text,
  key text not null unique,
  value jsonb,
  created_date timestamptz not null default now()
);
alter table public.platform_setting enable row level security;
drop policy if exists ps_select on public.platform_setting;
create policy ps_select on public.platform_setting for select to authenticated using (true);
drop policy if exists ps_write on public.platform_setting;
create policy ps_write on public.platform_setting for all to authenticated
  using (exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'))
  with check (exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

-- ============ Avis : seuls les clients ayant une reservation terminee peuvent noter ============
create or replace function public.enforce_review_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare uid text := auth.uid()::text; ok boolean;
begin
  if uid is null then return new; end if;
  if exists (select 1 from public.app_user u where u.id::text = uid and u.role = 'admin') then return new; end if;
  if TG_TABLE_NAME = 'review' then
    select exists (select 1 from public.booking b
                    where b.service_id::text = new.service_id::text and b.created_by_id::text = uid and b.status = 'completed') into ok;
  else
    select exists (select 1 from public.booking b
                    where b.id::text = new.booking_id::text and b.created_by_id::text = uid and b.status = 'completed') into ok;
  end if;
  if not ok then
    raise exception 'Seuls les clients ayant une reservation terminee peuvent noter un prestataire';
  end if;
  return new;
end;
$$;
drop trigger if exists review_eligibility on public.review;
create trigger review_eligibility before insert on public.review for each row execute function public.enforce_review_eligibility();
drop trigger if exists vendor_review_eligibility on public.vendor_review;
create trigger vendor_review_eligibility before insert on public.vendor_review for each row execute function public.enforce_review_eligibility();
