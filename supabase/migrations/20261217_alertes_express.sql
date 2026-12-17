-- Alertes admin pour les preuves de paiement EXPRESS (evenement a 7 jours ou moins) :
-- notification a 1 h puis a 2 h sans validation. Planifiee toutes les 10 minutes avec pg_cron (Supabase).
-- Ajoute 2 colonnes + 1 fonction ; ne supprime aucune donnee. Fonction non appelable depuis le site.

alter table public.payment_proof
  add column if not exists express_alert_1h_at timestamptz,
  add column if not exists express_alert_2h_at timestamptz;

create or replace function public.alert_express_proofs()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record; a record; h numeric; n integer := 0; v_title text; v_msg text;
begin
  for r in
    select p.id, p.amount, p.created_date, p.express_alert_1h_at, p.express_alert_2h_at
    from public.payment_proof p
    join public.booking b on b.id = p.booking_id
    where p.status = 'pending' and p.booking_id is not null
      and coalesce(p.proof_code, '') not like 'SAMPLE-%'
      and b.event_date is not null
      and (b.event_date::timestamptz - p.created_date::timestamptz) <= interval '7 days'
      and p.created_date::timestamptz > now() - interval '3 days'
      and (p.express_alert_1h_at is null or p.express_alert_2h_at is null)
  loop
    h := extract(epoch from (now() - r.created_date::timestamptz)) / 3600;
    if h >= 2 and r.express_alert_2h_at is null then
      v_title := '🚨 Paiement express EN RETARD';
      v_msg := 'Preuve express de ' || r.amount::bigint || ' FCFA en attente depuis plus de 2 h : à valider immédiatement.';
      update public.payment_proof set express_alert_2h_at = now(), express_alert_1h_at = coalesce(express_alert_1h_at, now()) where id = r.id;
    elsif h >= 1 and h < 2 and r.express_alert_1h_at is null then
      v_title := '⚡ Paiement express : 1 h écoulée';
      v_msg := 'Preuve express de ' || r.amount::bigint || ' FCFA en attente depuis 1 h : il reste 1 h pour la valider.';
      update public.payment_proof set express_alert_1h_at = now() where id = r.id;
    else
      continue;
    end if;
    for a in select id from public.app_user where role = 'admin' loop
      insert into public.notification (user_id, title, message, type, link, is_read)
      values (a.id, v_title, v_msg, 'payment', '/AdminDashboard?tab=payment_proofs', false);
    end loop;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.alert_express_proofs() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  if exists (select 1 from cron.job where jobname = 'alert_express_proofs') then
    perform cron.unschedule('alert_express_proofs');
  end if;
  perform cron.schedule('alert_express_proofs', '*/10 * * * *', 'select public.alert_express_proofs()');
exception when others then
  raise notice 'pg_cron indisponible (%). Activez l''extension pg_cron dans Supabase (Database > Extensions) puis relancez ce script.', sqlerrm;
end $$;
