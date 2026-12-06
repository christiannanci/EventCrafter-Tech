-- Lot 1 : commission par plan (8 % Basic / 6 % Premium / 5 % Gold).
-- Le taux et le plan sont figes dans le contrat a sa creation (article 5).
-- A executer dans l'editeur SQL de Supabase AVANT de fusionner la demande de fusion.
-- Sans danger : n'ajoute que deux colonnes, ne modifie ni ne supprime aucune donnee. Les RLS existantes s'appliquent.
alter table public.contract add column if not exists commission_rate numeric;
alter table public.contract add column if not exists plan_code text;
