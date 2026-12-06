-- Lot 3a : preuve de la prestation (check-in GPS, photos, code a 6 chiffres du jour J).
-- A executer dans l'editeur SQL de Supabase AVANT de fusionner la demande de fusion.
-- N'ajoute que 2 tables et 1 fonction ; ne modifie ni ne supprime aucune donnee. RLS activee.
-- Hypotheses : auth.uid() = app_user.id ; booking.planner_id = prestataire ; booking.created_by_id = client ; app_user.role = 'admin'.

-- Code du jour J : visible UNIQUEMENT par le client (le prestataire le saisit, il ne peut pas le lire).
create table if not exists public.service_code (
  id uuid not null default gen_random_uuid(),
  created_by_id uuid,
  created_by text,
  booking_id uuid primary key,
  client_id uuid not null,
  code text not null check (code ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now()
);
alter table public.service_code enable row level security;

drop policy if exists service_code_client_select on public.service_code;
create policy service_code_client_select on public.service_code for select to authenticated
  using (client_id::text = auth.uid()::text
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

drop policy if exists service_code_client_insert on public.service_code;
create policy service_code_client_insert on public.service_code for insert to authenticated
  with check (client_id::text = auth.uid()::text
              and exists (select 1 from public.booking b where b.id = booking_id and b.created_by_id::text = auth.uid()::text));

-- Preuves du prestataire : check-in GPS, photos, validation du code.
create table if not exists public.service_proof (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique,
  created_by_id uuid,
  created_by text,
  provider_id uuid not null,
  checkin_at timestamptz,
  checkin_lat double precision,
  checkin_lng double precision,
  checkin_accuracy double precision,
  photos jsonb not null default '[]'::jsonb,
  code_verified_at timestamptz,
  code_attempts int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.service_proof enable row level security;

drop policy if exists service_proof_select on public.service_proof;
create policy service_proof_select on public.service_proof for select to authenticated
  using (provider_id::text = auth.uid()::text
         or exists (select 1 from public.booking b where b.id = booking_id and b.created_by_id::text = auth.uid()::text)
         or exists (select 1 from public.app_user u where u.id::text = auth.uid()::text and u.role = 'admin'));

drop policy if exists service_proof_insert on public.service_proof;
create policy service_proof_insert on public.service_proof for insert to authenticated
  with check (provider_id::text = auth.uid()::text
              and exists (select 1 from public.booking b where b.id = booking_id and b.planner_id::text = auth.uid()::text));

-- Le prestataire peut completer check-in et photos, mais pas code_verified_at (reserve a la fonction ci-dessous).
drop policy if exists service_proof_update on public.service_proof;
create policy service_proof_update on public.service_proof for update to authenticated
  using (provider_id::text = auth.uid()::text and code_verified_at is null)
  with check (provider_id::text = auth.uid()::text and code_verified_at is null);

-- Verification du code par le prestataire (sans jamais lui reveler le code).
create or replace function public.verify_service_code(p_booking uuid, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare ok boolean;
begin
  if not exists (select 1 from public.booking b where b.id = p_booking and b.planner_id::text = auth.uid()::text) then
    return false;
  end if;
  -- 5 essais maximum, pour empecher de deviner le code
  if exists (select 1 from public.service_proof sp where sp.booking_id = p_booking and sp.code_attempts >= 5) then
    return false;
  end if;
  select (sc.code = p_code) into ok from public.service_code sc where sc.booking_id = p_booking;
  if coalesce(ok, false) then
    update public.service_proof set code_verified_at = now() where booking_id = p_booking and code_verified_at is null;
    return true;
  end if;
  update public.service_proof set code_attempts = code_attempts + 1 where booking_id = p_booking and code_verified_at is null;
  return false;
end;
$$;
revoke all on function public.verify_service_code(uuid, text) from public;
grant execute on function public.verify_service_code(uuid, text) to authenticated;

-- Le prestataire ne peut pas remettre a zero le compteur d'essais : seules ces colonnes sont modifiables par lui.
revoke update on public.service_proof from authenticated;
grant update (checkin_at, checkin_lat, checkin_lng, checkin_accuracy, photos) on public.service_proof to authenticated;
