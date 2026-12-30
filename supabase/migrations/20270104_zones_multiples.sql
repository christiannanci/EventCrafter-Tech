-- Guide, section 18 : un service peut etre propose dans plusieurs villes du referentiel (table `ville`), en plus de sa ville principale.
-- ADDITIF : une colonne avec valeur par defaut vide. Aucune donnee existante n'est modifiee ; les services actuels restent filtrables par `city`.
alter table public.service add column if not exists zone_cities text[] not null default '{}';
