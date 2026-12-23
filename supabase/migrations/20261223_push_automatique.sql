-- Push telephone automatique : chaque nouvelle ligne de public.notification declenche send-push.
-- A executer dans le SQL Editor de Supabase, puis (re)deployer la fonction send-push (verify_jwt desactive).
-- Idempotent. N'envoie rien pour les notifications existantes : seulement les nouvelles.

create extension if not exists pg_net with schema extensions;

-- Secret partage entre le declencheur et la fonction : genere ici, jamais affiche ni copie ailleurs.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_secret', 'Secret du declencheur de push');
  end if;
end $$;

-- Verification cote fonction (service_role uniquement) : le secret recu est-il le bon ?
create or replace function public.check_push_secret(p_secret text) returns boolean
language sql stable security definer set search_path = public, vault as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_secret' and decrypted_secret = p_secret and p_secret <> '');
$$;
revoke execute on function public.check_push_secret(text) from public, anon, authenticated;
grant execute on function public.check_push_secret(text) to service_role;

create or replace function public.notify_push() returns trigger
language plpgsql security definer set search_path = public, extensions, vault as $$
declare s text;
begin
  select decrypted_secret into s from vault.decrypted_secrets where name = 'push_secret' limit 1;
  if s is null or new.user_id is null then return new; end if;
  perform net.http_post(
    url := 'https://casdlqevfgxchrwwwunf.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s),
    body := jsonb_build_object('user_id', new.user_id, 'title', left(coalesce(new.title, 'EventCrafter'), 120),
                               'body', left(coalesce(new.message, ''), 300), 'url', coalesce(nullif(new.link, ''), '/')),
    timeout_milliseconds := 5000);
  return new;
exception when others then
  return new; -- une erreur de push ne doit jamais empecher la creation de la notification
end $$;
revoke execute on function public.notify_push() from public, anon, authenticated;

drop trigger if exists notification_push on public.notification;
create trigger notification_push after insert on public.notification
  for each row execute function public.notify_push();
