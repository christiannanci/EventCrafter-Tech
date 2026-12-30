-- LOT H : taxonomie annuaire (18 familles, 134 specialites) - ADDITIF, rien n'est supprime ni renomme.
-- Reutilise service_type (famille) et fonction (specialite). Identifiants stables du guide : F01..F18 / F01-S01..
-- Les anciens codes (SRV_*, BEAU...) et leurs 10 annonces ne sont PAS touches : leur rattachement aux nouvelles familles
-- se fait apres validation du tableau de correspondance (fichier separe).
-- F15 (hygiene/assainissement) et ses 7 specialites : statut 'reserved_inactive' = invisibles du public (lecture reservee
-- aux admins), aucune annonce ne peut y etre rattachee (garde ci-dessous). Activation : seulement sur decision de Josiane.
-- Idempotent.

alter table public.fonction add column if not exists name_en text;


insert into public.service_type (id, code_service, code_typeservice, name, name_en, abbreviation, description, status, is_sample, created_date, updated_date) values
  ('st-F01', 'F01', 'CAT_F01', 'Organisation & coordination', 'Planning & coordination', 'F01', 'Organisation & coordination', 'active', false, now(), now()),
  ('st-F02', 'F02', 'CAT_F02', 'Lieux & espaces', 'Venues & spaces', 'F02', 'Lieux & espaces', 'active', false, now(), now()),
  ('st-F03', 'F03', 'CAT_F03', 'Traiteurs & boissons', 'Catering & beverages', 'F03', 'Traiteurs & boissons', 'active', false, now(), now()),
  ('st-F04', 'F04', 'CAT_F04', 'Pâtisserie & desserts', 'Cakes & desserts', 'F04', 'Pâtisserie & desserts', 'active', false, now(), now()),
  ('st-F05', 'F05', 'CAT_F05', 'Décoration & art floral', 'Decor & florals', 'F05', 'Décoration & art floral', 'active', false, now(), now()),
  ('st-F06', 'F06', 'CAT_F06', 'Location de matériel', 'Equipment rentals', 'F06', 'Location de matériel', 'active', false, now(), now()),
  ('st-F07', 'F07', 'CAT_F07', 'Technique, son & lumière', 'Technical production, sound & lighting', 'F07', 'Technique, son & lumière', 'active', false, now(), now()),
  ('st-F08', 'F08', 'CAT_F08', 'Photo, vidéo & médias', 'Photography, video & media', 'F08', 'Photo, vidéo & médias', 'active', false, now(), now()),
  ('st-F09', 'F09', 'CAT_F09', 'Animation, musique & spectacles', 'Entertainment, music & performances', 'F09', 'Animation, musique & spectacles', 'active', false, now(), now()),
  ('st-F10', 'F10', 'CAT_F10', 'Mode, tenues & accessoires', 'Fashion, attire & accessories', 'F10', 'Mode, tenues & accessoires', 'active', false, now(), now()),
  ('st-F11', 'F11', 'CAT_F11', 'Beauté & bien-être', 'Beauty & grooming', 'F11', 'Beauté & bien-être', 'active', false, now(), now()),
  ('st-F12', 'F12', 'CAT_F12', 'Papeterie, cadeaux & communication', 'Stationery, gifts & communication', 'F12', 'Papeterie, cadeaux & communication', 'active', false, now(), now()),
  ('st-F13', 'F13', 'CAT_F13', 'Accueil, personnel & sécurité', 'Hospitality, staffing & security', 'F13', 'Accueil, personnel & sécurité', 'active', false, now(), now()),
  ('st-F14', 'F14', 'CAT_F14', 'Transport, hébergement & voyages', 'Transport, accommodation & travel', 'F14', 'Transport, hébergement & voyages', 'active', false, now(), now()),
  ('st-F15', 'F15', 'CAT_F15', 'Hygiène, nettoyage & assainissement', 'Sanitation, cleaning & hygiene', 'F15', 'Hygiène, nettoyage & assainissement', 'reserved_inactive', false, now(), now()),
  ('st-F16', 'F16', 'CAT_F16', 'Cérémonies, traditions & commémorations', 'Ceremony, traditions & remembrance', 'F16', 'Cérémonies, traditions & commémorations', 'active', false, now(), now()),
  ('st-F17', 'F17', 'CAT_F17', 'Enfants, famille & loisirs', 'Children, family & leisure', 'F17', 'Enfants, famille & loisirs', 'active', false, now(), now()),
  ('st-F18', 'F18', 'CAT_F18', 'Congrès, salons & événements professionnels', 'Conferences, exhibitions & corporate events', 'F18', 'Congrès, salons & événements professionnels', 'active', false, now(), now())
on conflict (id) do nothing;

insert into public.fonction (id, code, name, name_en, service_type_code, description, status, is_sample, created_date, updated_date) values
  ('fn-F01-S01', 'F01-S01', 'Organisateurs d’événements', 'Event planners', 'F01', 'Organisateurs d’événements', 'active', false, now(), now()),
  ('fn-F01-S02', 'F01-S02', 'Coordinateurs jour J', 'Day-of coordinators', 'F01', 'Coordinateurs jour J', 'active', false, now(), now()),
  ('fn-F01-S03', 'F01-S03', 'Planificateurs de mariage', 'Wedding planners', 'F01', 'Planificateurs de mariage', 'active', false, now(), now()),
  ('fn-F01-S04', 'F01-S04', 'Consultants en conception événementielle', 'Event design consultants', 'F01', 'Consultants en conception événementielle', 'active', false, now(), now()),
  ('fn-F01-S05', 'F01-S05', 'Organisateurs de fêtes privées', 'Private party planners', 'F01', 'Organisateurs de fêtes privées', 'active', false, now(), now()),
  ('fn-F01-S06', 'F01-S06', 'Organisateurs à distance / diaspora', 'Destination and diaspora planners', 'F01', 'Organisateurs à distance / diaspora', 'active', false, now(), now()),
  ('fn-F01-S07', 'F01-S07', 'Gestionnaires de budget et de prestataires', 'Budget and vendor management', 'F01', 'Gestionnaires de budget et de prestataires', 'active', false, now(), now()),
  ('fn-F02-S01', 'F02-S01', 'Salles de réception et banquets', 'Banquet and reception halls', 'F02', 'Salles de réception et banquets', 'active', false, now(), now()),
  ('fn-F02-S02', 'F02-S02', 'Hôtels et centres de congrès', 'Hotels and convention centers', 'F02', 'Hôtels et centres de congrès', 'active', false, now(), now()),
  ('fn-F02-S03', 'F02-S03', 'Jardins et espaces extérieurs', 'Gardens and outdoor spaces', 'F02', 'Jardins et espaces extérieurs', 'active', false, now(), now()),
  ('fn-F02-S04', 'F02-S04', 'Restaurants et espaces privés', 'Restaurants and private dining', 'F02', 'Restaurants et espaces privés', 'active', false, now(), now()),
  ('fn-F02-S05', 'F02-S05', 'Espaces culturels et communautaires', 'Cultural and community spaces', 'F02', 'Espaces culturels et communautaires', 'active', false, now(), now()),
  ('fn-F02-S06', 'F02-S06', 'Lieux de culte et espaces de cérémonie', 'Places of worship and ceremony spaces', 'F02', 'Lieux de culte et espaces de cérémonie', 'active', false, now(), now()),
  ('fn-F02-S07', 'F02-S07', 'Domaines et propriétés de réception', 'Estates and event properties', 'F02', 'Domaines et propriétés de réception', 'active', false, now(), now()),
  ('fn-F02-S08', 'F02-S08', 'Stades et grandes salles', 'Stadiums and large venues', 'F02', 'Stades et grandes salles', 'active', false, now(), now()),
  ('fn-F03-S01', 'F03-S01', 'Traiteurs et buffets', 'Caterers and buffets', 'F03', 'Traiteurs et buffets', 'active', false, now(), now()),
  ('fn-F03-S02', 'F03-S02', 'Cuisiniers de cuisine traditionnelle', 'Traditional cuisine chefs', 'F03', 'Cuisiniers de cuisine traditionnelle', 'active', false, now(), now()),
  ('fn-F03-S03', 'F03-S03', 'Chefs privés et repas gastronomiques', 'Private chefs and fine dining', 'F03', 'Chefs privés et repas gastronomiques', 'active', false, now(), now()),
  ('fn-F03-S04', 'F03-S04', 'Restauration mobile et stands culinaires', 'Mobile catering and food stalls', 'F03', 'Restauration mobile et stands culinaires', 'active', false, now(), now()),
  ('fn-F03-S05', 'F03-S05', 'Grillades et barbecue', 'Grill and barbecue catering', 'F03', 'Grillades et barbecue', 'active', false, now(), now()),
  ('fn-F03-S06', 'F03-S06', 'Bars mobiles et barmen', 'Mobile bars and bartenders', 'F03', 'Bars mobiles et barmen', 'active', false, now(), now()),
  ('fn-F03-S07', 'F03-S07', 'Jus, café et boissons sans alcool', 'Juice, coffee and soft-drink service', 'F03', 'Jus, café et boissons sans alcool', 'active', false, now(), now()),
  ('fn-F03-S08', 'F03-S08', 'Glace et distribution d’eau potable', 'Ice and drinking-water service', 'F03', 'Glace et distribution d’eau potable', 'active', false, now(), now()),
  ('fn-F04-S01', 'F04-S01', 'Pâtissiers et gâteaux de fête', 'Celebration cake makers', 'F04', 'Pâtissiers et gâteaux de fête', 'active', false, now(), now()),
  ('fn-F04-S02', 'F04-S02', 'Gâteaux de mariage personnalisés', 'Custom wedding cakes', 'F04', 'Gâteaux de mariage personnalisés', 'active', false, now(), now()),
  ('fn-F04-S03', 'F04-S03', 'Desserts et petits fours', 'Desserts and petit fours', 'F04', 'Desserts et petits fours', 'active', false, now(), now()),
  ('fn-F04-S04', 'F04-S04', 'Confiseries et chocolats', 'Confectionery and chocolates', 'F04', 'Confiseries et chocolats', 'active', false, now(), now()),
  ('fn-F04-S05', 'F04-S05', 'Tables de desserts et candy bars', 'Dessert tables and candy bars', 'F04', 'Tables de desserts et candy bars', 'active', false, now(), now()),
  ('fn-F04-S06', 'F04-S06', 'Glaces et crêpes', 'Ice cream and crepes', 'F04', 'Glaces et crêpes', 'active', false, now(), now()),
  ('fn-F05-S01', 'F05-S01', 'Décorateurs événementiels', 'Event decorators', 'F05', 'Décorateurs événementiels', 'active', false, now(), now()),
  ('fn-F05-S02', 'F05-S02', 'Fleuristes et compositions florales', 'Florists and floral arrangements', 'F05', 'Fleuristes et compositions florales', 'active', false, now(), now()),
  ('fn-F05-S03', 'F05-S03', 'Décoration de cérémonies et arches', 'Ceremony decor and arches', 'F05', 'Décoration de cérémonies et arches', 'active', false, now(), now()),
  ('fn-F05-S04', 'F05-S04', 'Ballons et décors thématiques', 'Balloon and themed decor', 'F05', 'Ballons et décors thématiques', 'active', false, now(), now()),
  ('fn-F05-S05', 'F05-S05', 'Scénographie et décors immersifs', 'Set design and immersive decor', 'F05', 'Scénographie et décors immersifs', 'active', false, now(), now()),
  ('fn-F05-S06', 'F05-S06', 'Arts de la table et stylisme', 'Tablescape styling', 'F05', 'Arts de la table et stylisme', 'active', false, now(), now()),
  ('fn-F05-S07', 'F05-S07', 'Décoration textile et artisanale', 'Textile and artisan decor', 'F05', 'Décoration textile et artisanale', 'active', false, now(), now()),
  ('fn-F05-S08', 'F05-S08', 'Décoration de scène et de fond photo', 'Stage and backdrop styling', 'F05', 'Décoration de scène et de fond photo', 'active', false, now(), now()),
  ('fn-F06-S01', 'F06-S01', 'Chaises, tables et mobilier', 'Chairs, tables and furniture', 'F06', 'Chaises, tables et mobilier', 'active', false, now(), now()),
  ('fn-F06-S02', 'F06-S02', 'Tentes, chapiteaux et structures', 'Tents and marquees', 'F06', 'Tentes, chapiteaux et structures', 'active', false, now(), now()),
  ('fn-F06-S03', 'F06-S03', 'Nappes, housses et linge', 'Linens and chair covers', 'F06', 'Nappes, housses et linge', 'active', false, now(), now()),
  ('fn-F06-S04', 'F06-S04', 'Vaisselle, verres et couverts', 'Tableware and glassware', 'F06', 'Vaisselle, verres et couverts', 'active', false, now(), now()),
  ('fn-F06-S05', 'F06-S05', 'Podiums, scènes et pistes de danse', 'Stages and dance floors', 'F06', 'Podiums, scènes et pistes de danse', 'active', false, now(), now()),
  ('fn-F06-S06', 'F06-S06', 'Matériel de cuisine et buffet', 'Kitchen and buffet equipment', 'F06', 'Matériel de cuisine et buffet', 'active', false, now(), now()),
  ('fn-F06-S07', 'F06-S07', 'Chauffage, ventilation et climatisation', 'Heating, fans and cooling', 'F06', 'Chauffage, ventilation et climatisation', 'active', false, now(), now()),
  ('fn-F06-S08', 'F06-S08', 'Barrières et gestion des files', 'Barriers and queue equipment', 'F06', 'Barrières et gestion des files', 'active', false, now(), now()),
  ('fn-F07-S01', 'F07-S01', 'Sonorisation et techniciens audio', 'Sound systems and audio technicians', 'F07', 'Sonorisation et techniciens audio', 'active', false, now(), now()),
  ('fn-F07-S02', 'F07-S02', 'Éclairage scénique et architectural', 'Stage and architectural lighting', 'F07', 'Éclairage scénique et architectural', 'active', false, now(), now()),
  ('fn-F07-S03', 'F07-S03', 'Écrans LED et vidéoprojecteurs', 'LED screens and projectors', 'F07', 'Écrans LED et vidéoprojecteurs', 'active', false, now(), now()),
  ('fn-F07-S04', 'F07-S04', 'Groupes électrogènes et énergie temporaire', 'Generators and temporary power', 'F07', 'Groupes électrogènes et énergie temporaire', 'active', false, now(), now()),
  ('fn-F07-S05', 'F07-S05', 'Techniciens de scène et régie', 'Stage crew and technical direction', 'F07', 'Techniciens de scène et régie', 'active', false, now(), now()),
  ('fn-F07-S06', 'F07-S06', 'Internet temporaire et Wi-Fi événementiel', 'Temporary internet and event Wi-Fi', 'F07', 'Internet temporaire et Wi-Fi événementiel', 'active', false, now(), now()),
  ('fn-F07-S07', 'F07-S07', 'Effets spéciaux et pyrotechnie autorisée', 'Special effects and permitted pyrotechnics', 'F07', 'Effets spéciaux et pyrotechnie autorisée', 'active', false, now(), now()),
  ('fn-F08-S01', 'F08-S01', 'Photographes événementiels', 'Event photographers', 'F08', 'Photographes événementiels', 'active', false, now(), now()),
  ('fn-F08-S02', 'F08-S02', 'Vidéastes et production vidéo', 'Videographers and video production', 'F08', 'Vidéastes et production vidéo', 'active', false, now(), now()),
  ('fn-F08-S03', 'F08-S03', 'Photobooths et bornes 360°', 'Photo booths and 360 booths', 'F08', 'Photobooths et bornes 360°', 'active', false, now(), now()),
  ('fn-F08-S04', 'F08-S04', 'Diffusion en direct et webinaires', 'Livestream and webinar production', 'F08', 'Diffusion en direct et webinaires', 'active', false, now(), now()),
  ('fn-F08-S05', 'F08-S05', 'Montage, albums et retouche', 'Editing, albums and retouching', 'F08', 'Montage, albums et retouche', 'active', false, now(), now()),
  ('fn-F08-S06', 'F08-S06', 'Photographie aérienne par drone autorisé', 'Authorized aerial photography', 'F08', 'Photographie aérienne par drone autorisé', 'active', false, now(), now()),
  ('fn-F08-S07', 'F08-S07', 'Créateurs de contenu événementiel', 'Event content creators', 'F08', 'Créateurs de contenu événementiel', 'active', false, now(), now()),
  ('fn-F09-S01', 'F09-S01', 'DJ et mixage musical', 'DJs and music mixing', 'F09', 'DJ et mixage musical', 'active', false, now(), now()),
  ('fn-F09-S02', 'F09-S02', 'Maîtres de cérémonie et animateurs', 'MCs and hosts', 'F09', 'Maîtres de cérémonie et animateurs', 'active', false, now(), now()),
  ('fn-F09-S03', 'F09-S03', 'Groupes musicaux et orchestres', 'Bands and orchestras', 'F09', 'Groupes musicaux et orchestres', 'active', false, now(), now()),
  ('fn-F09-S04', 'F09-S04', 'Chanteurs, chorales et solistes', 'Singers, choirs and soloists', 'F09', 'Chanteurs, chorales et solistes', 'active', false, now(), now()),
  ('fn-F09-S05', 'F09-S05', 'Musiciens traditionnels et percussionnistes', 'Traditional musicians and percussionists', 'F09', 'Musiciens traditionnels et percussionnistes', 'active', false, now(), now()),
  ('fn-F09-S06', 'F09-S06', 'Danseurs et troupes culturelles', 'Dancers and cultural troupes', 'F09', 'Danseurs et troupes culturelles', 'active', false, now(), now()),
  ('fn-F09-S07', 'F09-S07', 'Humoristes, magiciens et artistes de scène', 'Comedians, magicians and variety acts', 'F09', 'Humoristes, magiciens et artistes de scène', 'active', false, now(), now()),
  ('fn-F09-S08', 'F09-S08', 'Cours de danse et chorégraphes', 'Dance lessons and choreographers', 'F09', 'Cours de danse et chorégraphes', 'active', false, now(), now()),
  ('fn-F09-S09', 'F09-S09', 'Conférenciers et modérateurs', 'Speakers and moderators', 'F09', 'Conférenciers et modérateurs', 'active', false, now(), now()),
  ('fn-F10-S01', 'F10-S01', 'Tailleurs et couturiers', 'Tailors and dressmakers', 'F10', 'Tailleurs et couturiers', 'active', false, now(), now()),
  ('fn-F10-S02', 'F10-S02', 'Créateurs de tenues de cérémonie', 'Ceremonial fashion designers', 'F10', 'Créateurs de tenues de cérémonie', 'active', false, now(), now()),
  ('fn-F10-S03', 'F10-S03', 'Robes de mariée et boutiques nuptiales', 'Bridal gowns and salons', 'F10', 'Robes de mariée et boutiques nuptiales', 'active', false, now(), now()),
  ('fn-F10-S04', 'F10-S04', 'Costumes et tenues masculines', 'Suits and menswear', 'F10', 'Costumes et tenues masculines', 'active', false, now(), now()),
  ('fn-F10-S05', 'F10-S05', 'Location de tenues et accessoires', 'Attire and accessories rental', 'F10', 'Location de tenues et accessoires', 'active', false, now(), now()),
  ('fn-F10-S06', 'F10-S06', 'Tenues traditionnelles et tissus', 'Traditional attire and textiles', 'F10', 'Tenues traditionnelles et tissus', 'active', false, now(), now()),
  ('fn-F10-S07', 'F10-S07', 'Bijoutiers et créateurs d’accessoires', 'Jewelers and accessory makers', 'F10', 'Bijoutiers et créateurs d’accessoires', 'active', false, now(), now()),
  ('fn-F10-S08', 'F10-S08', 'Chaussures de cérémonie', 'Occasion footwear', 'F10', 'Chaussures de cérémonie', 'active', false, now(), now()),
  ('fn-F11-S01', 'F11-S01', 'Maquilleurs et maquilleuses', 'Makeup artists', 'F11', 'Maquilleurs et maquilleuses', 'active', false, now(), now()),
  ('fn-F11-S02', 'F11-S02', 'Coiffeurs et tresseurs', 'Hair stylists and braiders', 'F11', 'Coiffeurs et tresseurs', 'active', false, now(), now()),
  ('fn-F11-S03', 'F11-S03', 'Barbiers et soins masculins', 'Barbers and men''s grooming', 'F11', 'Barbiers et soins masculins', 'active', false, now(), now()),
  ('fn-F11-S04', 'F11-S04', 'Onglerie et manucure', 'Nail artists and manicures', 'F11', 'Onglerie et manucure', 'active', false, now(), now()),
  ('fn-F11-S05', 'F11-S05', 'Esthétique et soins pré-événement', 'Estheticians and pre-event care', 'F11', 'Esthétique et soins pré-événement', 'active', false, now(), now()),
  ('fn-F11-S06', 'F11-S06', 'Stylisme et conseil en image', 'Personal styling and image consulting', 'F11', 'Stylisme et conseil en image', 'active', false, now(), now()),
  ('fn-F12-S01', 'F12-S01', 'Invitations et faire-part imprimés', 'Printed invitations and announcement cards', 'F12', 'Invitations et faire-part imprimés', 'active', false, now(), now()),
  ('fn-F12-S02', 'F12-S02', 'Invitations numériques et sites d’événement', 'Digital invitations and event websites', 'F12', 'Invitations numériques et sites d’événement', 'active', false, now(), now()),
  ('fn-F12-S03', 'F12-S03', 'Graphistes et identité visuelle', 'Graphic designers and visual identity', 'F12', 'Graphistes et identité visuelle', 'active', false, now(), now()),
  ('fn-F12-S04', 'F12-S04', 'Imprimeurs et signalétique', 'Printing and signage', 'F12', 'Imprimeurs et signalétique', 'active', false, now(), now()),
  ('fn-F12-S05', 'F12-S05', 'Objets souvenirs et cadeaux invités', 'Favors and guest keepsakes', 'F12', 'Objets souvenirs et cadeaux invités', 'active', false, now(), now()),
  ('fn-F12-S06', 'F12-S06', 'Cadeaux d’entreprise et objets publicitaires', 'Corporate gifts and promotional goods', 'F12', 'Cadeaux d’entreprise et objets publicitaires', 'active', false, now(), now()),
  ('fn-F12-S07', 'F12-S07', 'Artisans et emballages personnalisés', 'Artisan gifts and custom packaging', 'F12', 'Artisans et emballages personnalisés', 'active', false, now(), now()),
  ('fn-F12-S08', 'F12-S08', 'Badges, programmes et livrets', 'Badges, programs and booklets', 'F12', 'Badges, programmes et livrets', 'active', false, now(), now()),
  ('fn-F13-S01', 'F13-S01', 'Hôtesses, stewards et accueil', 'Ushers and guest reception', 'F13', 'Hôtesses, stewards et accueil', 'active', false, now(), now()),
  ('fn-F13-S02', 'F13-S02', 'Serveurs et personnel de banquet', 'Waitstaff and banquet staff', 'F13', 'Serveurs et personnel de banquet', 'active', false, now(), now()),
  ('fn-F13-S03', 'F13-S03', 'Agents de sécurité habilités', 'Licensed or otherwise authorized security staff', 'F13', 'Agents de sécurité habilités', 'active', false, now(), now()),
  ('fn-F13-S04', 'F13-S04', 'Contrôle d’accès et billetterie sur place', 'Access control and onsite ticketing', 'F13', 'Contrôle d’accès et billetterie sur place', 'active', false, now(), now()),
  ('fn-F13-S05', 'F13-S05', 'Conciergerie et protocole VIP', 'Concierge and VIP protocol', 'F13', 'Conciergerie et protocole VIP', 'active', false, now(), now()),
  ('fn-F13-S06', 'F13-S06', 'Vestiaire et voiturier', 'Coat check and valet', 'F13', 'Vestiaire et voiturier', 'active', false, now(), now()),
  ('fn-F13-S07', 'F13-S07', 'Secouristes et assistance médicale autorisée', 'Qualified first aid and medical support', 'F13', 'Secouristes et assistance médicale autorisée', 'active', false, now(), now()),
  ('fn-F14-S01', 'F14-S01', 'Chauffeurs et location de véhicules', 'Chauffeurs and vehicle rental', 'F14', 'Chauffeurs et location de véhicules', 'active', false, now(), now()),
  ('fn-F14-S02', 'F14-S02', 'Navettes et transport collectif', 'Shuttles and group transport', 'F14', 'Navettes et transport collectif', 'active', false, now(), now()),
  ('fn-F14-S03', 'F14-S03', 'Voitures de mariage et véhicules de prestige', 'Wedding and luxury vehicles', 'F14', 'Voitures de mariage et véhicules de prestige', 'active', false, now(), now()),
  ('fn-F14-S04', 'F14-S04', 'Transport de matériel et logistique', 'Equipment transport and logistics', 'F14', 'Transport de matériel et logistique', 'active', false, now(), now()),
  ('fn-F14-S05', 'F14-S05', 'Hébergement et réservation de chambres', 'Accommodation and room blocks', 'F14', 'Hébergement et réservation de chambres', 'active', false, now(), now()),
  ('fn-F14-S06', 'F14-S06', 'Agences de voyages et excursions', 'Travel agencies and excursions', 'F14', 'Agences de voyages et excursions', 'active', false, now(), now()),
  ('fn-F14-S07', 'F14-S07', 'Guides et assistance aux délégations', 'Guides and delegation support', 'F14', 'Guides et assistance aux délégations', 'active', false, now(), now()),
  ('fn-F15-S01', 'F15-S01', 'Location de toilettes mobiles standard', 'Standard portable restroom rentals', 'F15', 'Location de toilettes mobiles standard', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S02', 'F15-S02', 'Toilettes mobiles VIP et remorques sanitaires', 'VIP mobile restrooms and restroom trailers', 'F15', 'Toilettes mobiles VIP et remorques sanitaires', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S03', 'F15-S03', 'Stations de lavage des mains', 'Handwashing stations', 'F15', 'Stations de lavage des mains', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S04', 'F15-S04', 'Nettoyage avant, pendant et après événement', 'Pre-, during- and post-event cleaning', 'F15', 'Nettoyage avant, pendant et après événement', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S05', 'F15-S05', 'Collecte et gestion des déchets', 'Waste collection and management', 'F15', 'Collecte et gestion des déchets', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S06', 'F15-S06', 'Entretien et vidange sanitaires autorisés', 'Authorized restroom servicing and waste removal', 'F15', 'Entretien et vidange sanitaires autorisés', 'reserved_inactive', false, now(), now()),
  ('fn-F15-S07', 'F15-S07', 'Solutions d’accessibilité sanitaire', 'Accessible restroom solutions', 'F15', 'Solutions d’accessibilité sanitaire', 'reserved_inactive', false, now(), now()),
  ('fn-F16-S01', 'F16-S01', 'Officiants et célébrants', 'Officiants and celebrants', 'F16', 'Officiants et célébrants', 'active', false, now(), now()),
  ('fn-F16-S02', 'F16-S02', 'Conseillers et accompagnateurs de cérémonie traditionnelle', 'Traditional ceremony facilitators', 'F16', 'Conseillers et accompagnateurs de cérémonie traditionnelle', 'active', false, now(), now()),
  ('fn-F16-S03', 'F16-S03', 'Artisans et fournisseurs d’objets cérémoniels', 'Ceremonial artisans and suppliers', 'F16', 'Artisans et fournisseurs d’objets cérémoniels', 'active', false, now(), now()),
  ('fn-F16-S04', 'F16-S04', 'Coordination funéraire et commémorations', 'Funeral and remembrance coordination', 'F16', 'Coordination funéraire et commémorations', 'active', false, now(), now()),
  ('fn-F16-S05', 'F16-S05', 'Entreprises de pompes funèbres habilitées', 'Authorized funeral service providers', 'F16', 'Entreprises de pompes funèbres habilitées', 'active', false, now(), now()),
  ('fn-F16-S06', 'F16-S06', 'Transport funéraire autorisé', 'Authorized funeral transport', 'F16', 'Transport funéraire autorisé', 'active', false, now(), now()),
  ('fn-F16-S07', 'F16-S07', 'Décoration et hommages commémoratifs', 'Memorial decorations and tributes', 'F16', 'Décoration et hommages commémoratifs', 'active', false, now(), now()),
  ('fn-F16-S08', 'F16-S08', 'Impression de programmes d’hommage', 'Memorial program printing', 'F16', 'Impression de programmes d’hommage', 'active', false, now(), now()),
  ('fn-F17-S01', 'F17-S01', 'Animateurs de fêtes pour enfants', 'Children’s entertainers', 'F17', 'Animateurs de fêtes pour enfants', 'active', false, now(), now()),
  ('fn-F17-S02', 'F17-S02', 'Ateliers créatifs et activités éducatives', 'Creative and educational activities', 'F17', 'Ateliers créatifs et activités éducatives', 'active', false, now(), now()),
  ('fn-F17-S03', 'F17-S03', 'Maquillage artistique pour enfants', 'Children’s face painting', 'F17', 'Maquillage artistique pour enfants', 'active', false, now(), now()),
  ('fn-F17-S04', 'F17-S04', 'Structures gonflables et jeux', 'Inflatables and games', 'F17', 'Structures gonflables et jeux', 'active', false, now(), now()),
  ('fn-F17-S05', 'F17-S05', 'Garde d’enfants événementielle qualifiée', 'Qualified event childcare', 'F17', 'Garde d’enfants événementielle qualifiée', 'active', false, now(), now()),
  ('fn-F17-S06', 'F17-S06', 'Jeux et activités sportives encadrées', 'Supervised recreational sports', 'F17', 'Jeux et activités sportives encadrées', 'active', false, now(), now()),
  ('fn-F17-S07', 'F17-S07', 'Mascottes et personnages', 'Mascots and character entertainers', 'F17', 'Mascottes et personnages', 'active', false, now(), now()),
  ('fn-F18-S01', 'F18-S01', 'Agences de congrès et salons', 'Conference and exhibition agencies', 'F18', 'Agences de congrès et salons', 'active', false, now(), now()),
  ('fn-F18-S02', 'F18-S02', 'Conception et montage de stands', 'Exhibition booth design and installation', 'F18', 'Conception et montage de stands', 'active', false, now(), now()),
  ('fn-F18-S03', 'F18-S03', 'Interprètes et traduction événementielle', 'Interpreters and event translation', 'F18', 'Interprètes et traduction événementielle', 'active', false, now(), now()),
  ('fn-F18-S04', 'F18-S04', 'Location de cabines et matériel d’interprétation', 'Interpretation booths and equipment', 'F18', 'Location de cabines et matériel d’interprétation', 'active', false, now(), now()),
  ('fn-F18-S05', 'F18-S05', 'Solutions d’inscription et badges', 'Registration and badge systems', 'F18', 'Solutions d’inscription et badges', 'active', false, now(), now()),
  ('fn-F18-S06', 'F18-S06', 'Événements hybrides et plateformes virtuelles', 'Hybrid and virtual event platforms', 'F18', 'Événements hybrides et plateformes virtuelles', 'active', false, now(), now()),
  ('fn-F18-S07', 'F18-S07', 'Team building et ateliers professionnels', 'Team building and corporate workshops', 'F18', 'Team building et ateliers professionnels', 'active', false, now(), now()),
  ('fn-F18-S08', 'F18-S08', 'Agences de relations publiques et activation de marque', 'PR and brand activation agencies', 'F18', 'Agences de relations publiques et activation de marque', 'active', false, now(), now())
on conflict (id) do nothing;

-- F15 reserve : lecture publique interdite (l'API ne renvoie jamais ces lignes aux visiteurs, clients ou prestataires).
drop policy if exists allow_read_service_type on public.service_type;
create policy allow_read_service_type on public.service_type for select using (status is distinct from 'reserved_inactive' or public.is_admin());
drop policy if exists allow_read_fonction on public.fonction;
create policy allow_read_fonction on public.fonction for select using (status is distinct from 'reserved_inactive' or public.is_admin());

-- Aucune annonce publique ne peut etre rattachee a une famille/specialite reservee (un admin peut preparer une fiche MASQUEE ;
-- le service_role et l'editeur SQL ne sont pas concernes).
create or replace function public.guard_reserved_category()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then return new; end if;
  if public.is_admin() and coalesce(new.is_hidden, false) then return new; end if;
  if exists (select 1 from public.service_type t where t.code_service = new.service_type_code and t.status = 'reserved_inactive')
     or exists (select 1 from public.fonction f where f.status = 'reserved_inactive' and coalesce(new.function_codes, '[]'::jsonb) ? f.code)
  then
    raise exception 'Categorie reservee : non disponible pour le moment' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_reserved_category() from public, anon;
drop trigger if exists trg_guard_reserved_category on public.service;
create trigger trg_guard_reserved_category before insert or update on public.service
  for each row execute function public.guard_reserved_category();
