-- EventCrafter - Check-in GPS decide par le SERVEUR (colonnes verifiees sur la base reelle : les identifiants sont de type text).
-- 1) point GPS du lieu (saisi dans le contrat), 2) historique des check-ins, 3) fonction record_checkin,
-- 4) le navigateur n'a plus le droit d'ecrire lui-meme les coordonnees ou l'heure du check-in.

alter table public.contract      add column if not exists delivery_lat double precision;
alter table public.contract      add column if not exists delivery_lng double precision;
alter table public.service_proof add column if not exists checkin_status text;        -- ok | far | unverified
alter table public.service_proof add column if not exists checkin_distance_m integer;

create table if not exists public.checkin_log (
  id uuid primary key default gen_random_uuid(),
  booking_id text not null,
  provider_id text not null,
  at timestamptz not null default now(),
  lat double precision, lng double precision, accuracy double precision,
  distance_m integer,
  status text not null,        -- ok | far | unverified | refused_precision | refused_far | refused_window
  reason text
);
create index if not exists checkin_log_booking_idx on public.checkin_log (booking_id, at desc);
alter table public.checkin_log enable row level security;
revoke all on public.checkin_log from anon, authenticated;
grant select on public.checkin_log to authenticated;
drop policy if exists checkin_log_select on public.checkin_log;
create policy checkin_log_select on public.checkin_log for select to authenticated
  using (provider_id = auth.uid()::text
         or exists (select 1 from public.booking b where b.id = booking_id and b.created_by_id = auth.uid()::text)
         or exists (select 1 from public.app_user u where u.id = auth.uid()::text and u.role = 'admin'));

-- Seuils (modifiables ici) : precision max 150 m ; signale au-dela de 250 m ; refuse au-dela de 1 000 m ;
-- fenetre : de 3 h avant minuit (heure du Cameroun) le jour J jusqu'a 48 h apres minuit du jour J.
create or replace function public.record_checkin(p_booking text, p_lat double precision, p_lng double precision, p_accuracy double precision)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  caller text := auth.uid()::text;
  b record;
  v_lat double precision; v_lng double precision;
  v_dist integer; v_status text; v_win_start timestamptz; v_win_end timestamptz;
  c_max_acc constant double precision := 150;
  c_far constant integer := 250;
  c_refuse constant integer := 1000;
begin
  if caller is null then return jsonb_build_object('status','refused','reason','auth'); end if;
  select * into b from public.booking where id = p_booking;
  if not found or b.planner_id is distinct from caller then
    return jsonb_build_object('status','refused','reason','not_allowed');
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    return jsonb_build_object('status','refused','reason','position');
  end if;

  -- 1) precision du signal
  if p_accuracy is null or p_accuracy > c_max_acc then
    insert into public.checkin_log(booking_id, provider_id, lat, lng, accuracy, status, reason)
    values (p_booking, caller, p_lat, p_lng, p_accuracy, 'refused_precision', 'precision');
    return jsonb_build_object('status','refused','reason','precision','accuracy',p_accuracy);
  end if;

  -- 2) fenetre horaire (si la date de l'evenement est connue)
  if b.event_date is not null then
    v_win_start := (b.event_date::timestamp at time zone 'Africa/Douala') - interval '3 hours';
    v_win_end   := (b.event_date::timestamp at time zone 'Africa/Douala') + interval '48 hours';
    if now() < v_win_start or now() > v_win_end then
      insert into public.checkin_log(booking_id, provider_id, lat, lng, accuracy, status, reason)
      values (p_booking, caller, p_lat, p_lng, p_accuracy, 'refused_window', 'window');
      return jsonb_build_object('status','refused','reason','window','event_date',b.event_date);
    end if;
  end if;

  -- 3) distance au lieu (dernier contrat ayant un point GPS)
  select c.delivery_lat, c.delivery_lng into v_lat, v_lng
  from public.contract c
  where c.booking_id = p_booking and c.delivery_lat is not null and c.delivery_lng is not null
  order by coalesce(c.updated_date, c.created_date) desc limit 1;

  if v_lat is null then
    v_status := 'unverified';
  else
    v_dist := round(2 * 6371000 * asin(sqrt(
        power(sin(radians(p_lat - v_lat) / 2), 2) +
        cos(radians(v_lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - v_lng) / 2), 2))))::integer;
    if v_dist > c_refuse then
      insert into public.checkin_log(booking_id, provider_id, lat, lng, accuracy, distance_m, status, reason)
      values (p_booking, caller, p_lat, p_lng, p_accuracy, v_dist, 'refused_far', 'distance');
      return jsonb_build_object('status','refused','reason','distance','distance_m',v_dist);
    end if;
    v_status := case when v_dist > c_far then 'far' else 'ok' end;
  end if;

  insert into public.checkin_log(booking_id, provider_id, lat, lng, accuracy, distance_m, status)
  values (p_booking, caller, p_lat, p_lng, p_accuracy, v_dist, v_status);

  -- enregistrement dans la preuve (heure fixee par le serveur) ; un check-in "ok" n'est jamais ecrase
  perform set_config('app.in_checkin', '1', true);
  insert into public.service_proof (booking_id, provider_id, created_by_id, checkin_at, checkin_lat, checkin_lng, checkin_accuracy, checkin_status, checkin_distance_m)
  values (p_booking, caller, auth.uid(), now(), p_lat, p_lng, p_accuracy, v_status, v_dist)
  on conflict (booking_id) do update set
    checkin_at = now(), checkin_lat = excluded.checkin_lat, checkin_lng = excluded.checkin_lng,
    checkin_accuracy = excluded.checkin_accuracy, checkin_status = excluded.checkin_status,
    checkin_distance_m = excluded.checkin_distance_m
  where public.service_proof.code_verified_at is null
    and (public.service_proof.checkin_at is null or coalesce(public.service_proof.checkin_status,'') <> 'ok');
  perform set_config('app.in_checkin', '', true);

  return jsonb_build_object('status', v_status, 'distance_m', v_dist, 'accuracy', p_accuracy);
end $$;
revoke all on function public.record_checkin(text, double precision, double precision, double precision) from public, anon;
grant execute on function public.record_checkin(text, double precision, double precision, double precision) to authenticated;

-- Le navigateur ne peut plus ecrire lui-meme le check-in (ni a l'insertion, ni a la mise a jour).
create or replace function public.guard_service_proof_checkin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(current_setting('app.in_checkin', true), '') = '1' then return new; end if;
  if exists (select 1 from public.app_user u where u.id = auth.uid()::text and u.role = 'admin') then return new; end if;
  if tg_op = 'INSERT' then
    new.checkin_at := null; new.checkin_lat := null; new.checkin_lng := null; new.checkin_accuracy := null;
    new.checkin_status := null; new.checkin_distance_m := null;
  else
    new.checkin_at := old.checkin_at; new.checkin_lat := old.checkin_lat; new.checkin_lng := old.checkin_lng;
    new.checkin_accuracy := old.checkin_accuracy; new.checkin_status := old.checkin_status; new.checkin_distance_m := old.checkin_distance_m;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_service_proof_checkin on public.service_proof;
create trigger trg_guard_service_proof_checkin before insert or update on public.service_proof
for each row execute function public.guard_service_proof_checkin();

-- ANNULATION : drop trigger trg_guard_service_proof_checkin on public.service_proof;
