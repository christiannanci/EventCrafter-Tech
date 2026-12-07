// EventCrafter - regles commerciales : SOURCE UNIQUE.
// Reference : "Proposition finale : paiements, commissions et verification" (3 dec. 2026)
// et page "Garanties prestataires". Modifier ici, nulle part ailleurs.

// ---------- Commission par plan (sur la somme effectivement versee au prestataire) ----------
export const COMMISSION_BY_PLAN = { basic: 0.08, premium: 0.06, gold: 0.05 };
export const DEFAULT_PLAN = "basic";
export const commissionRateForPlan = (plan) => COMMISSION_BY_PLAN[String(plan || "").toLowerCase()] ?? COMMISSION_BY_PLAN[DEFAULT_PLAN];
export const commissionAmount = (base, rate) => Math.round((Number(base) || 0) * (Number(rate) || 0));
export const formatPercent = (rate) => `${Math.round((Number(rate) || 0) * 1000) / 10} %`.replace(".", ",");

// ---------- Echeancier du client ----------
export const PAYMENT_STEPS = { reservation: 0.10, contract: 0.50, balance: 0.40 };

// Delais (jours / heures)
export const DEADLINES = {
  balanceDueDaysBefore: 5,        // solde a payer au plus tard a J-5
  reminderDaysBefore: [7, 5],     // rappels automatiques
  vendorMayCancelDaysBefore: 3,   // sans paiement du solde a J-3 le prestataire peut annuler
  gridFillHours: 72,              // le client remplit la grille dans les 72 h
  autoReleaseHours: 72,           // liberation automatique du solde sans litige
  vendorContestHours: 48,         // contestation du prestataire
  clientAbsentContestHours: 24,   // contestation "client absent"
  clientAbsentWaitMinutes: 30,    // attente avant de declarer "client absent"
  disputeDecisionBusinessDays: 5, // decision de l'administrateur
  cancelFreeHoursAfterReservation: 48,
  expressMaxDays: 7,              // reservation express : 7 jours ou moins
  urgentMaxHours: 48,             // urgence : moins de 48 h
};

// ---------- Avance au prestataire (a la signature du contrat) ----------
export const ADVANCE = {
  newVendor: 0.20,
  verifiedVendor: 0.30,
  verifiedExpress: 0.40,
  urgentMax: 0.40,
  verifiedMinSuccessfulJobs: 3,   // prestataire verifie ET au moins 3 prestations reussies
};
export function advanceRate({ verified, successfulJobs = 0, express = false }) {
  const eligible = !!verified && successfulJobs >= ADVANCE.verifiedMinSuccessfulJobs;
  if (!eligible) return ADVANCE.newVendor;
  return express ? ADVANCE.verifiedExpress : ADVANCE.verifiedVendor;
}

// Calendrier des paiements selon le delai avant l'evenement (en jours)
export function paymentSchedule(daysBeforeEvent) {
  const d = Number(daysBeforeEvent);
  if (d <= DEADLINES.expressMaxDays) {
    return { mode: d * 24 < DEADLINES.urgentMaxHours ? "urgent" : "express", reservation: 0, contract: 1, balance: 0, balanceDueDaysBefore: null };
  }
  if (d < 30) return { mode: "standard_court", reservation: 0, contract: PAYMENT_STEPS.reservation + PAYMENT_STEPS.contract, balance: PAYMENT_STEPS.balance, balanceDueDaysBefore: DEADLINES.balanceDueDaysBefore };
  return { mode: "standard", ...PAYMENT_STEPS, balanceDueDaysBefore: DEADLINES.balanceDueDaysBefore };
}

// Echeancier concret d'une reservation : prochaine tranche a payer selon ce qui est deja paye.
export function paymentPlan({ total, paidAmount = 0, daysBeforeEvent = 30, forceFull = false }) {
  const T = Number(total) || 0;
  // Client qui annule plusieurs fois sur place : 100 % a la reservation
  const sch = forceFull ? { mode: "express", reservation: 0, contract: 1, balance: 0 } : paymentSchedule(daysBeforeEvent);
  const steps = [];
  let cum = 0;
  const add = (label, share) => { if (share > 0) { cum = Math.min(1, cum + share); steps.push({ label, share, cumulative: cum, target: Math.round(T * cum) }); } };
  if (sch.mode === "express" || sch.mode === "urgent") {
    add("Paiement integral a la signature du contrat", 1);
  } else {
    add("Reservation", sch.reservation);
    add("Signature du contrat", sch.contract);
    add(`Solde (au plus tard ${DEADLINES.balanceDueDaysBefore} jours avant)`, sch.balance);
  }
  const paid = Number(paidAmount) || 0;
  const nextStep = steps.find((st) => st.target - paid > 1);
  const next = nextStep ? { ...nextStep, amount: Math.max(0, nextStep.target - paid) } : null;
  return { mode: sch.mode, steps, next, paid, total: T, fullyPaid: !next && T > 0 };
}

// ---------- Annulation par le client : part du total conservee par le prestataire ----------
export const CANCEL_STANDARD = [
  { key: "free_48h", label: "Dans les 48 h suivant la reservation, avant le contrat", share: 0 },
  { key: "before_contract", label: "Apres 48 h, avant le contrat", share: 0.10 },
  { key: "d30_plus", label: "30 jours ou plus avant", share: 0.30 },
  { key: "d29_d8", label: "Entre 29 et 8 jours avant", share: 0.50 },
  { key: "d7_h72", label: "Entre 7 jours et 72 h avant", share: 0.70 },
  { key: "h72_h24", label: "Entre 72 h et 24 h avant", share: 0.90 },
  { key: "lt_24h", label: "Moins de 24 h avant", share: 1 },
  { key: "on_site", label: "Sur place ou client absent", share: 1 },
];
export const CANCEL_EXPRESS = [
  { key: "express_before_advance", label: "Avant le versement de l'avance", share: 0 },
  { key: "express_gt_24h", label: "Apres l'avance, plus de 24 h avant la livraison", share: 0.50 },
  { key: "express_lt_24h", label: "Moins de 24 h avant la livraison", share: 1 },
  { key: "on_site", label: "Sur place ou client absent", share: 1 },
];
// Retourne { key, label, share } pour une annulation du client
export function cancellationShare({ contractSigned, hoursSinceReservation = 0, hoursBeforeEvent = 0, express = false, advancePaid = false, onSite = false }) {
  const pick = (list, key) => list.find((r) => r.key === key);
  if (onSite) return pick(CANCEL_STANDARD, "on_site");
  if (express) {
    if (!advancePaid) return pick(CANCEL_EXPRESS, "express_before_advance");
    return hoursBeforeEvent > 24 ? pick(CANCEL_EXPRESS, "express_gt_24h") : pick(CANCEL_EXPRESS, "express_lt_24h");
  }
  if (!contractSigned) return hoursSinceReservation <= DEADLINES.cancelFreeHoursAfterReservation ? pick(CANCEL_STANDARD, "free_48h") : pick(CANCEL_STANDARD, "before_contract");
  if (hoursBeforeEvent < 24) return pick(CANCEL_STANDARD, "lt_24h");
  if (hoursBeforeEvent < 72) return pick(CANCEL_STANDARD, "h72_h24");
  if (hoursBeforeEvent < 24 * 8) return pick(CANCEL_STANDARD, "d7_h72");
  if (hoursBeforeEvent < 24 * 30) return pick(CANCEL_STANDARD, "d29_d8");
  return pick(CANCEL_STANDARD, "d30_plus");
}

// ---------- Grille d'evaluation en 10 points ----------
export const GRID_POINTS = [
  { n: 1, key: "ponctualite", label: "Ponctualite", weight: 0.10, check: "Arrivee et installation terminee a l'heure convenue ; retard tolere : 30 min" },
  { n: 2, key: "personnel", label: "Personnel", weight: 0.10, check: "Nombre de personnes prevu present, tenue convenue" },
  { n: 3, key: "quantites", label: "Quantites", weight: 0.15, check: "Portions, nombre d'articles, nombre de photos, etc. conformes au contrat" },
  { n: 4, key: "qualite", label: "Qualite et conformite", weight: 0.15, check: "Resultat conforme aux references validees (menu, theme, photos d'exemple)" },
  { n: 5, key: "materiel", label: "Materiel", weight: 0.10, check: "Equipements prevus fournis et en etat de marche" },
  { n: 6, key: "duree", label: "Duree", weight: 0.10, check: "Prestation assuree sur toute la duree convenue" },
  { n: 7, key: "hygiene", label: "Hygiene et securite", weight: 0.05, check: "Respect du lieu, des regles d'hygiene et des consignes de securite" },
  { n: 8, key: "professionnalisme", label: "Professionnalisme", weight: 0.05, check: "Comportement courtois et respectueux envers le client et les invites" },
  { n: 9, key: "communication", label: "Communication", weight: 0.05, check: "Reponses et confirmations dans les delais avant et pendant l'evenement" },
  { n: 10, key: "cloture", label: "Cloture", weight: 0.15, check: "Demontage, nettoyage, remise des livrables apres l'evenement dans le delai prevu" },
];
export const GRID_LEVELS = { conforme: 1, partiel: 0.5, non_conforme: 0 };
export const GRID_THRESHOLDS = { full: 0.90, proportional: 0.60 };
// levels : { ponctualite: 'conforme' | 'partiel' | 'non_conforme', ... } ; point absent = conforme
export function gridScore(levels = {}) {
  return GRID_POINTS.reduce((s, p) => s + p.weight * (GRID_LEVELS[levels[p.key]] ?? 1), 0);
}
// Part du prix versee au prestataire selon le score ; null = litige automatique (< 60 %)
export function payoutShareFromScore(score) {
  const s = Math.round((Number(score) || 0) * 10000) / 10000;
  if (s >= GRID_THRESHOLDS.full) return 1;
  if (s >= GRID_THRESHOLDS.proportional) return s;
  return null;
}

// ---------- Autres tarifs (valeurs de la proposition ; a valider par l'equipe) ----------
export const FREE_WITHDRAWALS_PER_MONTH = 1;
// Preuves et sanctions
export const MIN_PROOF_PHOTOS_EXCEPTION = 1;   // exception accordee par l'administrateur (prestation sans lieu photographiable)
export const MIN_PROOF_PHOTOS = 3;           // photos minimum prises dans l'application
export const REPEAT_ONSITE_LIMIT = 2;        // annulations "client absent" avant paiement de 100 % a la reservation
export const PROVIDER_CANCEL_BADGE_LIMIT = 2;// annulations du prestataire avant perte du badge verifie
export const WITHDRAWAL_FEE_FCFA = 500;      // frais fixes apres le retrait gratuit du mois (MONTANT A FIXER par l'equipe)
// Frais indicatifs des operateurs (part du paiement client), a confirmer avec chaque operateur
export const OPERATOR_FEES = { orange_momo: [0.015, 0.022], mtn_momo: [0.015, 0.022], cinetpay: [0.025, 0.035] };
export const EXPRESS_VALIDATION_HOURS = 2;   // l'administrateur valide les paiements express en moins de 2 h

// Part du prix a payer pour debloquer les coordonnees (messagerie)
export const CONTACT_UNLOCK_SHARE = 0.10;
