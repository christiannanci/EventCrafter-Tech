-- AUDIT RLS EventCrafter : requetes en LECTURE SEULE (aucune modification).
-- A coller dans Supabase > SQL Editor, une requete a la fois, puis me transmettre les resultats (aucun secret n'y apparait).

-- 1) Tables SANS securite par ligne (RLS desactivee) : tout utilisateur connu de l'API peut les lire/modifier.
select c.relname as table_sans_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 2) Tables avec RLS activee mais AUCUNE policy (tout est bloque, y compris l'app).
select c.relname as table_rls_sans_policy
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)
order by 1;

-- 3) Policies trop permissives (condition toujours vraie) pour ecriture ou pour le public/anon.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and (coalesce(qual,'true') in ('true','(true)') or coalesce(with_check,'true') in ('true','(true)') or 'anon' = any(roles) or 'public' = any(roles))
  and cmd <> 'SELECT'
order by tablename, policyname;

-- 4) Policies de LECTURE ouvertes a tous (a verifier table par table : donnees personnelles ?).
select tablename, policyname, roles, qual
from pg_policies
where schemaname = 'public' and cmd in ('SELECT','ALL') and coalesce(qual,'true') in ('true','(true)')
order by tablename;

-- 5) Droits de colonne/table accordes a anon ou authenticated (champs sensibles modifiables directement ?).
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon') and privilege_type in ('INSERT','UPDATE','DELETE')
order by 1,2,3;

-- 6) Fonctions SECURITY DEFINER (contournent la RLS) : verifier qu'elles controlent auth.uid().
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by 1;

-- 7) Buckets de stockage : taille et formats autorises (doivent etre limites).
select id, public, file_size_limit, allowed_mime_types from storage.buckets;
