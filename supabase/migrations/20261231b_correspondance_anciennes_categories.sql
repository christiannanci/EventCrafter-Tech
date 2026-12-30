-- LOT I : correspondance entre l'existant et les 17 familles / 127 specialites (guide, sections 1 et 5). ADDITIF et idempotent.
-- Rien n'est supprime ni renomme : les 14 anciens types et les 46 anciennes fonctions restent en base.
-- 1) On enregistre la correspondance sur les anciennes lignes (colonnes family_code / specialty_code).
-- 2) On rattache les annonces visibles existantes a leur nouvelle famille ; leurs anciens function_codes sont CONSERVES.
-- A executer apres validation du tableau de correspondance. Le service_role / l'editeur SQL ne sont pas soumis au garde F15.

alter table public.service_type add column if not exists family_code text;
alter table public.fonction add column if not exists specialty_code text;

-- 1a) anciens types -> familles (SRV_AGR : aucune famille evenementielle, on le laisse vide)
update public.service_type t set family_code = m.f
from (values
  ('BEAU','F11'), ('SRV_FASHION','F10'), ('SRV_PHOTO','F08'), ('SRV_PLANNER','F01'), ('SRV_MAR','F09'),
  ('SRV_CATERER','F03'), ('SRV_DECOR','F05'), ('SRV_DJ','F09'), ('SRV_ANIM','F09'), ('SRV_GIFTS','F12'),
  ('SRV_KIDS','F17'), ('SRV_RITUAL','F16'), ('SRV_VENUE','F02')
) as m(code, f)
where t.code_service = m.code and t.family_code is distinct from m.f;

-- 1b) anciennes fonctions -> specialites
update public.fonction f set specialty_code = m.s
from (values
  ('CAT_BUFFET','F03-S01'), ('CAT_DESSERT','F04-S03'), ('CAT_DRINK','F03-S06'), ('CAT_STYLING','F05-S06'), ('CAT_TRADITIONAL','F03-S02'),
  ('DEC_CULTURAL','F05-S07'), ('DEC_FLORIST','F05-S02'), ('DEC_RENTAL','F06-S01'), ('DEC_STAGE','F05-S08'), ('DEC_STYLIST','F05-S05'),
  ('ENT_BAND','F09-S03'), ('ENT_CHOIR','F09-S04'), ('ENT_DANCE','F09-S06'), ('ENT_DJ_MC','F09-S01'), ('ENT_GRIOT','F09-S07'),
  ('FASH_ACCESSORY','F10-S07'), ('FASH_HEADWRAP','F10-S07'), ('FASH_JEWELRY','F10-S07'), ('FASH_TAILOR','F10-S06'),
  ('GIFT_BOX','F12-S07'), ('GIFT_CARD','F12-S05'), ('GIFT_CRAFT','F12-S07'), ('GIFT_DIGITAL','F12-S02'),
  ('KID_CARE','F17-S05'), ('KID_ELDER','F13-S05'), ('KID_GAME','F17-S03'),
  ('MED_BOOTH','F08-S03'), ('MED_EDIT','F08-S05'), ('MED_PHOTO','F08-S01'), ('MED_STREAM','F08-S04'), ('MED_VIDEO','F08-S02'),
  ('PLAN_BUDGET','F01-S07'), ('PLAN_CERTIFIED','F01-S01'), ('PLAN_EQUIPMENT','F07-S04'), ('PLAN_LOGISTICS','F14-S04'), ('PLAN_SECURITY','F13-S03'),
  ('RIT_ADVISOR','F16-S02'), ('RIT_BLESSING','F16-S02'), ('RIT_LIBATION','F16-S02'), ('RIT_MUSIC','F09-S05'), ('RIT_OFFICIANT','F16-S01'),
  ('VEN_GARDEN','F02-S03'), ('VEN_HOTEL','F02-S01'), ('VEN_RELIGIOUS','F02-S06'), ('VEN_TRADITIONAL','F02-S05'), ('VEN_VILLAGE','F02-S05')
) as m(code, s)
where f.code = m.code and f.specialty_code is distinct from m.s;

-- 2) Doublon : "Luxury Engagement for Peculiar" existe deux fois ; on masque la plus recente (reversible : is_hidden = false).
update public.service set is_hidden = true
where id = (select id from public.service where trim(title) = 'Luxury Engagement for Peculiar' order by created_date desc nulls last, id desc limit 1)
  and (select count(*) from public.service where trim(title) = 'Luxury Engagement for Peculiar') > 1;

-- 3) Annonces -> famille (service_type_code, category = nom de la famille, comme le fait deja le front) + specialite ajoutee aux function_codes.
update public.service s set
  service_type_code = m.f,
  category = (select t.name from public.service_type t where t.code_service = m.f),
  function_codes = (
    select coalesce(jsonb_agg(distinct v), '[]'::jsonb)
    from jsonb_array_elements_text(coalesce(s.function_codes, '[]'::jsonb) || to_jsonb(m.sp)) as v
  )
from (values
  ('_l_gance Moderne',                            'SRV_FASHION', 'F10', array['F10-S07']),
  ('Luxury Engagement for Peculiar',              'SRV_FASHION', 'F10', array[]::text[]),
  ('Communication visuelle et Design graphique',  'SRV_PHOTO',   'F12', array['F12-S03']),
  ('Event Concept Planner',                       'SRV_PLANNER', 'F01', array['F01-S04']),
  ('Ma_tre de c_r_monie',                        'SRV_MAR',     'F09', array['F09-S02']),
  ('Maquillage',                                  'BEAU',        'F11', array['F11-S01'])
) as m(title, old_code, f, sp)
where s.service_type_code = m.old_code
  and s.title ilike '%' || m.title || '%';
