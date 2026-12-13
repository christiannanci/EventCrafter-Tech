-- EventCrafter - Limitation de debit PARTAGEE entre toutes les instances serverless (Vercel).
-- Les fonctions api/ appellent check_rate_limit() avec la cle de service ; personne d'autre n'y a acces.
-- Ne modifie aucune table existante. A executer une seule fois dans Supabase > SQL Editor.

create table if not exists public.api_rate_limit (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);
alter table public.api_rate_limit enable row level security;   -- aucune policy : inaccessible depuis le navigateur
revoke all on public.api_rate_limit from anon, authenticated;

create or replace function public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  insert into public.api_rate_limit as r (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end,
    count        = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end
  returning count into c;

  -- Menage occasionnel des anciennes lignes (1 appel sur 200).
  if random() < 0.005 then
    delete from public.api_rate_limit where window_start < now() - interval '1 day';
  end if;

  return c <= p_max;
end $$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
