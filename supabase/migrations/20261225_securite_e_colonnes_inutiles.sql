-- LOT E : retire de vendor_profile les colonnes de cles de paiement, lisibles par n'importe quel visiteur
-- (la lecture de vendor_profile est publique) et utilisees nulle part dans l'application ni dans api/.
-- Securite : refuse de supprimer une colonne qui contient des donnees. Idempotent.
do $$
declare c text; n bigint;
begin
  foreach c in array array['payment_api_key','payment_api_secret','payment_merchant_id','payment_api_provider'] loop
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'vendor_profile' and column_name = c) then
      execute format('select count(*) from public.vendor_profile where %I is not null', c) into n;
      if n > 0 then
        raise exception 'La colonne % contient % valeur(s) : suppression annulee', c, n;
      end if;
      execute format('alter table public.vendor_profile drop column %I', c);
    end if;
  end loop;
end $$;
