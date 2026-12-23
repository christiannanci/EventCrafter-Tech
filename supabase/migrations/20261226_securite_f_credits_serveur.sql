-- LOT F : les credits de leads et les recompenses sont attribues par le SERVEUR (fonctions ci-dessous),
-- plus depuis le navigateur. Le navigateur peut toujours DEPENSER un credit, jamais en AJOUTER.
-- A executer APRES validation, et AVANT/AVEC le deploiement du code (le code appelle ces fonctions). Idempotent.
-- Prerequis : lot A (fonction guard_vendor_profile).

-- ---------------------------------------------------------------------------
-- F1. Garde-fou : hausse de reward_credits / purchased_leads_allowance / account_balance interdite hors fonction serveur.
--     La fonction de garde s'execute avec les droits de l'APPELANT : quand c'est une des fonctions serveur ci-dessous
--     (proprietaire de la base) qui modifie la ligne, current_user n'est plus "authenticated" et la garde laisse passer.
--     Un client ne peut pas changer current_user.
-- ---------------------------------------------------------------------------
create or replace function public.guard_vendor_profile()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  col text;
begin
  if auth.uid() is null or current_user not in ('authenticated', 'anon') or public.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.account_balance := 0;
    new.reward_credits := 0;
    new.purchased_leads_allowance := 0;
    if new.verification_status = 'verified' then new.verification_status := 'unverified'; end if;
    return new;
  end if;
  if coalesce(new.account_balance, 0) > coalesce(old.account_balance, 0) then
    raise exception 'Le solde ne peut pas etre augmente depuis le navigateur' using errcode = '42501';
  end if;
  if coalesce(new.reward_credits, 0) > coalesce(old.reward_credits, 0)
     or coalesce(new.purchased_leads_allowance, 0) > coalesce(old.purchased_leads_allowance, 0) then
    raise exception 'Les credits de leads sont attribues par le serveur' using errcode = '42501';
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

-- ---------------------------------------------------------------------------
-- F2. Achat d'un pack de credits : prix fixe cote serveur, debit du solde et ajout des credits ensemble.
-- ---------------------------------------------------------------------------
create or replace function public.buy_lead_pack(p_pack_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid text := auth.uid()::text;
  v_credits numeric; v_price numeric; v_label text;
  vp public.vendor_profile%rowtype;
begin
  if uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;

  select p.credits, p.price, p.label into v_credits, v_price, v_label
  from (values ('pack_5', 5, 250, 'Starter'), ('pack_10', 10, 400, 'Popular'), ('pack_25', 25, 1000, 'Pro')) as p(id, credits, price, label)
  where p.id = p_pack_id;
  if not found then raise exception 'Pack inconnu' using errcode = '22023'; end if;

  select * into vp from public.vendor_profile where user_id = uid for update;
  if not found then raise exception 'Profil prestataire introuvable' using errcode = 'P0002'; end if;
  if coalesce(vp.account_balance, 0) < v_price then
    raise exception 'Solde insuffisant' using errcode = 'P0001';
  end if;

  update public.vendor_profile
     set account_balance = coalesce(account_balance, 0) - v_price,
         reward_credits  = coalesce(reward_credits, 0) + v_credits
   where id = vp.id;

  insert into public."transaction" (id, user_id, amount, type, status, description, created_by_id)
  values (gen_random_uuid()::text, uid, -v_price, 'ad_fee', 'completed',
          format('Pack %s credits leads - %s', v_credits, v_label), uid);

  return jsonb_build_object('credits_added', v_credits, 'price', v_price,
                            'balance', coalesce(vp.account_balance, 0) - v_price,
                            'reward_credits', coalesce(vp.reward_credits, 0) + v_credits);
end $$;

-- ---------------------------------------------------------------------------
-- F3. Recompenses automatiques : l'eligibilite est calculee ICI (reservations terminees, avis approuve, profil verifie),
--     une seule fois par recompense (meme regle de doublon qu'avant : le nom figure deja dans une transaction 'reward'). Retourne la liste des recompenses accordees.
-- ---------------------------------------------------------------------------
create or replace function public.claim_auto_rewards()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid text := auth.uid()::text;
  vp public.vendor_profile%rowtype;
  done_n int; reviews_n int;
  r record;
  granted jsonb := '[]'::jsonb;
  ok boolean;
begin
  if uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select * into vp from public.vendor_profile where user_id = uid for update;
  if not found then return granted; end if;

  select count(*) into done_n from public.booking where planner_id = uid and status = 'completed';
  select count(*) into reviews_n from public.vendor_review where provider_id = uid and status = 'approved';

  for r in
    select * from (values
      ('FIRST_BOOKING',    2, 1, 'Première réservation'),
      ('VERIFIED_PROFILE', 3, 1, 'Profil vérifié'),
      ('FIRST_REVIEW',     2, 0, 'Premier avis reçu'),
      ('TEN_BOOKINGS',     5, 2, '10 réservations complétées')
    ) as t(code, amount, credits, name)
  loop
    ok := case r.code
      when 'FIRST_BOOKING'    then done_n >= 1
      when 'VERIFIED_PROFILE' then vp.verification_status = 'verified'
      when 'FIRST_REVIEW'     then reviews_n >= 1
      when 'TEN_BOOKINGS'     then done_n >= 10
    end;
    if ok and not exists (
      select 1 from public."transaction" where user_id = uid and type = 'reward' and position(r.name in description) > 0
    ) then
          update public.vendor_profile
         set account_balance = coalesce(account_balance, 0) + r.amount,
             reward_credits  = coalesce(reward_credits, 0) + r.credits
       where id = vp.id;
          insert into public."transaction" (id, user_id, amount, type, status, description, created_by_id)
      values (gen_random_uuid()::text, uid, r.amount, 'reward', 'completed', 'Récompense: ' || r.name, uid);
      granted := granted || jsonb_build_object('code', r.code, 'amount', r.amount, 'credits', r.credits);
    end if;
  end loop;
  return granted;
end $$;

-- ---------------------------------------------------------------------------
-- F4. Recompense de performance : 3 contrats termines dans le mois, une fois par mois.
-- ---------------------------------------------------------------------------
create or replace function public.claim_performance_reward()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid text := auth.uid()::text;
  vp public.vendor_profile%rowtype;
  n int;
  v_credit constant numeric := 3.5;
  m_start timestamptz := date_trunc('month', now());
begin
  if uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  select * into vp from public.vendor_profile where user_id = uid for update;
  if not found then return null; end if;
  if vp.last_performance_reward is not null and vp.last_performance_reward >= m_start then return null; end if;

  select count(*) into n from public.booking
   where planner_id = uid and status = 'completed' and created_date >= m_start;
  if n < 3 then
    return jsonb_build_object('eligible', false, 'contractsCount', n, 'contractsRequired', 3);
  end if;

  update public.vendor_profile
     set reward_credits = coalesce(reward_credits, 0) + v_credit,
         last_performance_reward = now(),
         contracts_this_month = n
   where id = vp.id;
  insert into public."transaction" (id, user_id, amount, type, status, description, created_by_id)
  values (gen_random_uuid()::text, uid, v_credit, 'commission', 'completed',
          format('Récompense Performance: %s contrats conclus ce mois', n), uid);

  return jsonb_build_object('eligible', true, 'contractsCount', n, 'creditAwarded', v_credit);
end $$;

do $$
declare f text;
begin
  foreach f in array array['buy_lead_pack(text)', 'claim_auto_rewards()', 'claim_performance_reward()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
