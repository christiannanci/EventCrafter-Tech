-- Guide, section 17 : rappel 48 h apres l'inscription d'un prestataire qui n'a encore publie aucun service.
-- Canal : notification dans l'application (table `notification`, deja affichee par la cloche) : aucun email n'est envoye,
-- donc aucun consentement supplementaire n'est requis. Un seul rappel par prestataire. Planifie toutes les heures (pg_cron).
-- Ajoute 1 colonne + 1 fonction ; ne supprime ni ne modifie aucune donnee existante.

alter table public.vendor_profile add column if not exists onboarding_reminder_at timestamptz;

create or replace function public.remind_incomplete_vendors()
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record; n integer := 0;
begin
  for r in
    select v.id, v.user_id
    from public.vendor_profile v
    where v.onboarding_reminder_at is null
      and v.created_date::timestamptz <= now() - interval '48 hours'
      and v.created_date::timestamptz >= now() - interval '14 days'
      and not exists (select 1 from public.service s where s.planner_id = v.user_id and not coalesce(s.is_hidden, false))
  loop
    insert into public.notification (user_id, title, message, type, link, is_read)
    values (r.user_id, 'Votre fiche prestataire est presque prête',
            'Publiez votre premier service pour apparaître dans le Marché : quatre étapes, brouillon enregistré à chaque pas.',
            'system', '/VendorDashboard?tab=listings', false);
    update public.vendor_profile set onboarding_reminder_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.remind_incomplete_vendors() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  if exists (select 1 from cron.job where jobname = 'remind_incomplete_vendors') then
    perform cron.unschedule('remind_incomplete_vendors');
  end if;
  perform cron.schedule('remind_incomplete_vendors', '0 * * * *', 'select public.remind_incomplete_vendors()');
exception when others then
  raise notice 'pg_cron indisponible (%). Activez l''extension pg_cron dans Supabase puis relancez ce script.', sqlerrm;
end $$;
