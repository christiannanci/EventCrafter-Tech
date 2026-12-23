-- LOT A : garde-fous financiers, lectures restreintes, droits des fonctions.
-- A executer APRES validation (jamais automatiquement). Idempotent : peut etre relance sans risque.
-- Principe : le service_role, le SQL editor et pg_cron (auth.uid() null) ne sont JAMAIS bloques ;
-- l'administrateur (public.is_admin()) non plus. Seuls les clients et prestataires connectes sont encadres.

-- ---------------------------------------------------------------------------
-- A1. Preuves de paiement : un utilisateur ne peut pas valider sa propre preuve.
-- ---------------------------------------------------------------------------
create or replace function public.guard_payment_proof()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_admin() then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.validated_by := null;
    new.validated_date := null;
    new.admin_notes := null;
    new.is_archived := false;
    return new;
  elsif tg_op = 'UPDATE' then
    raise exception 'Modification de la preuve de paiement reservee a l''administration' using errcode = '42501';
  end if;
  if old.status = 'pending' then return old; end if;
  raise exception 'Suppression de la preuve de paiement reservee a l''administration' using errcode = '42501';
end $$;

drop trigger if exists trg_guard_payment_proof on public.payment_proof;
create trigger trg_guard_payment_proof before insert or update or delete on public.payment_proof
for each row execute function public.guard_payment_proof();

-- ---------------------------------------------------------------------------
-- A2. Versements aux prestataires : creation possible, mais toujours "en attente" ;
--     seule l'administration (ou le serveur) approuve, modifie ou supprime.
-- ---------------------------------------------------------------------------
create or replace function public.guard_provider_payout()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_admin() then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    new.transaction_status := 'pending_approval';
    new.cash_voucher_number := null;
    return new;
  end if;
  raise exception 'Modification des versements reservee a l''administration' using errcode = '42501';
end $$;

drop trigger if exists trg_guard_provider_payout on public.provider_payout;
create trigger trg_guard_provider_payout before insert or update or delete on public.provider_payout
for each row execute function public.guard_provider_payout();

-- ---------------------------------------------------------------------------
-- A3. Transactions : un utilisateur ne peut ni changer un montant/une identite,
--     ni passer une transaction en "completed" ou "refunded" ; il peut seulement
--     bloquer (litige), liberer ou remettre en sequestre comme aujourd'hui.
-- ---------------------------------------------------------------------------
create or replace function public.guard_transaction()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text;
begin
  if auth.uid() is null or public.is_admin() then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    raise exception 'Suppression de transaction reservee a l''administration' using errcode = '42501';
  elsif tg_op = 'UPDATE' then
    foreach col in array array['user_id','amount','currency','type','payment_method','reference_id','booking_id'] loop
      if to_jsonb(new) -> col is distinct from to_jsonb(old) -> col then
        raise exception 'Modification du champ % interdite', col using errcode = '42501';
      end if;
    end loop;
    if new.status is distinct from old.status then
      if not (new.status in ('blocked','released','escrow_held') and old.status in ('escrow_held','blocked')) then
        raise exception 'Changement de statut de transaction reserve a l''administration' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_transaction on public.transaction;
create trigger trg_guard_transaction before update or delete on public.transaction
for each row execute function public.guard_transaction();

-- ---------------------------------------------------------------------------
-- A4. Reservations : le montant paye ou libere ne peut pas etre augmente depuis le navigateur
--     (c'est l'administration, apres validation d'une preuve, ou le serveur qui le fait).
-- ---------------------------------------------------------------------------
create or replace function public.guard_booking_money()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if coalesce(new.paid_amount, 0) > 0 or coalesce(new.amount_released, 0) > 0 then
      raise exception 'Montant paye reserve a l''administration' using errcode = '42501';
    end if;
  elsif coalesce(new.paid_amount, 0) > coalesce(old.paid_amount, 0)
     or coalesce(new.amount_released, 0) > coalesce(old.amount_released, 0) then
    raise exception 'Montant paye reserve a l''administration' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_booking_money on public.booking;
create trigger trg_guard_booking_money before insert or update on public.booking
for each row execute function public.guard_booking_money();

-- ---------------------------------------------------------------------------
-- A5. Profils : le solde ne peut qu'etre depense par l'utilisateur (jamais augmente),
--     l'abonnement, la suspension et la verification sont reserves a l'administration.
-- ---------------------------------------------------------------------------
create or replace function public.guard_vendor_profile()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  col text;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.account_balance := 0;
    if new.verification_status = 'verified' then new.verification_status := 'unverified'; end if;
    return new;
  end if;
  if coalesce(new.account_balance, 0) > coalesce(old.account_balance, 0) then
    raise exception 'Le solde ne peut pas etre augmente depuis le navigateur' using errcode = '42501';
  end if;
  foreach col in array array['plan','subscription_status','subscription_end_date','account_suspended'] loop
    if to_jsonb(new) -> col is distinct from to_jsonb(old) -> col then
      raise exception 'Modification du champ % reservee a l''administration', col using errcode = '42501';
    end if;
  end loop;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    raise exception 'La verification est reservee a l''administration' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_vendor_profile on public.vendor_profile;
create trigger trg_guard_vendor_profile before insert or update on public.vendor_profile
for each row execute function public.guard_vendor_profile();

create or replace function public.guard_client_profile()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.account_balance := 0;
    if new.verification_status = 'verified' then new.verification_status := 'unverified'; end if;
    return new;
  end if;
  if coalesce(new.account_balance, 0) > coalesce(old.account_balance, 0) then
    raise exception 'Le solde ne peut pas etre augmente depuis le navigateur' using errcode = '42501';
  end if;
  if new.verification_status is distinct from old.verification_status and new.verification_status = 'verified' then
    raise exception 'La verification est reservee a l''administration' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_client_profile on public.client_profile;
create trigger trg_guard_client_profile before insert or update on public.client_profile
for each row execute function public.guard_client_profile();

-- ---------------------------------------------------------------------------
-- A6. Recus et remboursements clients : ecriture reservee a l'administration
--     (aujourd'hui seules des pages admin les ecrivent ; le serveur passe par service_role).
-- ---------------------------------------------------------------------------
drop policy if exists insert_own_receipt on public.receipt;
drop policy if exists update_own_receipt on public.receipt;
drop policy if exists delete_own_receipt on public.receipt;
drop policy if exists receipt_write_admin on public.receipt;
create policy receipt_write_admin on public.receipt for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists insert_own_client_refund on public.client_refund;
drop policy if exists update_own_client_refund on public.client_refund;
drop policy if exists delete_own_client_refund on public.client_refund;
drop policy if exists client_refund_write_admin on public.client_refund;
create policy client_refund_write_admin on public.client_refund for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- A7. Lectures : chacun ne lit que ses notifications, invites et lignes de budget.
--     (l'auteur d'une ligne la voit toujours : necessaire car l'application relit ce qu'elle insere.)
-- ---------------------------------------------------------------------------
drop policy if exists allow_read_notification on public.notification;
drop policy if exists read_own_notification on public.notification;
create policy read_own_notification on public.notification for select to authenticated
  using (user_id = auth.uid()::text or created_by_id = auth.uid()::text or public.is_admin());

drop policy if exists allow_read_guest on public.guest;
drop policy if exists read_own_guest on public.guest;
create policy read_own_guest on public.guest for select to authenticated
  using (created_by_id = auth.uid()::text or public.is_admin());

drop policy if exists allow_read_budget_item on public.budget_item;
drop policy if exists read_own_budget_item on public.budget_item;
create policy read_own_budget_item on public.budget_item for select to authenticated
  using (created_by_id = auth.uid()::text or public.is_admin());

-- Le quota mensuel de demandes (PostRequest) lisait les notifications d'autres prestataires :
-- on l'expose maintenant sous forme d'un simple compteur.
create or replace function public.monthly_post_request_count(p_vendor text)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::int from public.notification
  where user_id = p_vendor and type = 'post_request' and created_date >= date_trunc('month', now());
$$;
revoke execute on function public.monthly_post_request_count(text) from public, anon;
grant execute on function public.monthly_post_request_count(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- A8. Fonctions : plus d'appel possible sans connexion (hors is_admin/has_staff_access,
--     utilisees dans les politiques RLS evaluees aussi pour les visiteurs).
-- ---------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('contest_cancellation','decide_photo_exception','request_photo_exception',
                        'service_code_progress','verify_service_code','record_checkin',
                        'alert_express_proofs','check_rate_limit')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;

-- Chemin de recherche fige pour les fonctions de controle d'acces (evite le detournement par schema).
alter function public.is_admin() set search_path = public, pg_temp;
alter function public.has_staff_access(text) set search_path = public, pg_temp;
