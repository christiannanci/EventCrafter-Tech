// Les 25 types d'evenement (guide, sections 10 et 17) : memes identifiants que public/planning/Planning_Config.json
// (test : npm run test:market). Les 10 anciens identifiants anglais restent valides sur les services deja publies.
// [id, FR, EN, groupe FR, groupe EN]
export const EVENT_TYPES = [
  ['civil', 'Mariage civil', 'Civil wedding', 'Mariages', 'Weddings'],
  ['religious', 'Mariage religieux', 'Religious wedding', 'Mariages', 'Weddings'],
  ['traditional', 'Dot / mariage traditionnel', 'Traditional wedding / dot', 'Culture & traditions', 'Culture & traditions'],
  ['reception', 'Réception de mariage', 'Wedding reception', 'Mariages', 'Weddings'],
  ['engagement', 'Fiançailles', 'Engagement', 'Famille & célébrations', 'Family & celebrations'],
  ['anniversary', 'Anniversaire de mariage', 'Wedding anniversary', 'Famille & célébrations', 'Family & celebrations'],
  ['birthday', 'Anniversaire', 'Birthday', 'Famille & célébrations', 'Family & celebrations'],
  ['baby', 'Baby shower / naissance', 'Baby shower / birth', 'Famille & célébrations', 'Family & celebrations'],
  ['baptism', 'Baptême / cérémonie du nom', 'Christening / naming ceremony', 'Famille & célébrations', 'Family & celebrations'],
  ['graduation', 'Remise de diplôme', 'Graduation', 'Famille & célébrations', 'Family & celebrations'],
  ['festival', 'Festival culturel', 'Cultural festival', 'Culture & traditions', 'Culture & traditions'],
  ['rites', 'Rite de passage', 'Rite of passage', 'Culture & traditions', 'Culture & traditions'],
  ['enthronement', 'Intronisation', 'Enthronement', 'Culture & traditions', 'Culture & traditions'],
  ['funeral', 'Funérailles / veillée', 'Funeral / wake', 'Funérailles & commémorations', 'Funerals & remembrance'],
  ['memorial', 'Commémoration / levée de deuil', 'Memorial / remembrance', 'Funérailles & commémorations', 'Funerals & remembrance'],
  ['conference', 'Conférence / séminaire', 'Conference / seminar', 'Entreprise & conférences', 'Corporate & conferences'],
  ['exhibition', 'Salon / exposition', 'Trade show / exhibition', 'Entreprise & conférences', 'Corporate & conferences'],
  ['team', 'Team building', 'Team building', 'Entreprise & conférences', 'Corporate & conferences'],
  ['gala', 'Gala / lancement de produit', 'Gala / product launch', 'Entreprise & conférences', 'Corporate & conferences'],
  ['faith', 'Rencontre religieuse', 'Faith gathering', 'Communauté & événements publics', 'Community & public events'],
  ['association', 'Association / réunion familiale', 'Association / family reunion', 'Communauté & événements publics', 'Community & public events'],
  ['charity', 'Événement caritatif', 'Charity event', 'Communauté & événements publics', 'Community & public events'],
  ['concert', 'Concert / spectacle', 'Concert / show', 'Communauté & événements publics', 'Community & public events'],
  ['sport', 'Événement sportif', 'Sporting event', 'Communauté & événements publics', 'Community & public events'],
  ['other', 'Autre événement', 'Other event', 'Autres', 'Other'],
];

// Ancien identifiant -> libelles et types actuels qu'il couvre (pour filtrer sans migrer les donnees).
export const LEGACY_EVENT_TYPES = {
  Wedding: ['Mariage', 'Wedding', ['civil', 'religious', 'traditional', 'reception', 'engagement', 'anniversary']],
  Birthday: ['Anniversaire', 'Birthday', ['birthday', 'anniversary']],
  Corporate: ['Entreprise', 'Corporate', ['team', 'exhibition', 'gala', 'conference']],
  Conference: ['Conférence', 'Conference', ['conference', 'exhibition']],
  'Baby Shower': ['Baby shower', 'Baby shower', ['baby', 'baptism']],
  Graduation: ['Remise de diplôme', 'Graduation', ['graduation']],
  Religious: ['Religieux', 'Religious', ['religious', 'faith', 'baptism']],
  Funeral: ['Funérailles', 'Funeral', ['funeral', 'memorial']],
  Concert: ['Concert', 'Concert', ['concert', 'festival']],
  Other: ['Autre', 'Other', ['other']],
};

export const matchesOccasion = (types, occ) =>
  Array.isArray(types) && types.some((t) => t === occ || (LEGACY_EVENT_TYPES[t] && LEGACY_EVENT_TYPES[t][2].includes(occ)));
