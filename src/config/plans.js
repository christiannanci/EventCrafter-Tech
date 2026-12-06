// Source unique des prix mensuels des abonnements (FCFA).
// Utilisee par la page Tarifs, la fenetre d'upsell des prospects et l'ecran admin.
export const PLAN_PRICES = {
  premium_monthly: 10000,
  gold_monthly: 25000,
};

// Mise en avant sur la page d'accueil : uniquement via l'option publicite hebdomadaire (plus de lien avec le plan Gold).
export const PLAN_RANK = {};

// Option publicite hebdomadaire (guide d'accueil) : 10 000 FCFA par semaine.
// Pendant la semaine payee : mise en avant sur la page d'accueil uniquement. Le badge "Verifie" est gratuit et separe.
export const BOOST_PRICE_WEEKLY = 10000;
export const isBoostActive = (vp) =>
  !!(vp && vp.smart_match_boost_active && vp.smart_match_boost_expiry && new Date(vp.smart_match_boost_expiry) > new Date());

// Prix de deblocage d'un prospect pour un prestataire en plan Basic (FCFA),
// proposition finale : 1 000 / 2 000 / 4 000 FCFA par client qui contacte le prestataire (a valider par l'equipe).
export const LEAD_PRICES_FCFA = { small: 1000, medium: 2000, large: 4000 };
