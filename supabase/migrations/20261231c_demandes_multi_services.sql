-- LOT K : "Publier une demande" en 3 etapes avec plusieurs services (guide, sections 13-14). ADDITIF.
-- Une demande parente (service_request) + une ligne par service = une ligne existante de public.lead (request_id).
-- Le flux prestataires existant (onglet Prospects, notifications, limites par plan) reste inchange. Aucune facturation modifiee.

create table if not exists public.service_request (
  id text primary key default gen_random_uuid()::text,
  created_by_id text not null default auth.uid()::text,
  client_name text,
  event_type text not null,
  event_date date not null,
  city text,
  guest_count text,
  budget_mode text not null default 'discuss' check (budget_mode in ('global','per_service','discuss')),
  budget_min numeric check (budget_min is null or budget_min >= 0),
  budget_max numeric check (budget_max is null or budget_max >= 0),
  urgent boolean not null default false,
  description text,
  status text not null default 'published' check (status in ('draft','published','awaiting_reply','quote_received','closed','cancelled')),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  check (budget_max is null or budget_min is null or budget_max >= budget_min)
);
alter table public.service_request enable row level security;

drop policy if exists read_own_service_request on public.service_request;
create policy read_own_service_request on public.service_request for select
  using (created_by_id = auth.uid()::text or public.has_staff_access('sales'));
drop policy if exists insert_own_service_request on public.service_request;
create policy insert_own_service_request on public.service_request for insert
  with check (created_by_id = auth.uid()::text and event_date >= current_date);
drop policy if exists update_own_service_request on public.service_request;
create policy update_own_service_request on public.service_request for update
  using (created_by_id = auth.uid()::text or public.is_admin())
  with check (created_by_id = auth.uid()::text or public.is_admin());

alter table public.lead add column if not exists request_id text;
alter table public.lead add column if not exists family_code text;
alter table public.lead add column if not exists specialty_code text;
alter table public.lead add column if not exists budget_min numeric;
alter table public.lead add column if not exists budget_max numeric;
alter table public.lead add column if not exists urgent boolean not null default false;
create index if not exists lead_request_id_idx on public.lead (request_id);
