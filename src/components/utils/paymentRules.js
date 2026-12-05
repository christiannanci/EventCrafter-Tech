// Fichier de configuration unique : commissions, echeancier, avance, delais, annulation et grille d'evaluation.
// Source : "EventCrafter - Proposition finale : paiements, commissions et verification" (decembre 2026).
// Modifier un taux ici le met a jour dans tous les contrats generes.
export const PAYMENT_RULES = {
  commissionByPlan: { free: 8, premium: 6, gold: 5 },
  planLabels: { free: "Basic", premium: "Premium", gold: "Gold" },
  advance: { newVendor: 20, verified: 30, expressVerified: 40, verifiedMinCompleted: 3 },
  balanceDaysBefore: 5,
  unpaidCancelDaysBefore: 3,
  reminderDaysBefore: [7, 5],
  evaluationHours: 72,
  contestHours: 48,
  noShowWaitMinutes: 30,
  noShowContestHours: 24,
  disputeDecisionDays: 5,
  minProofPhotos: 3,
  schedules: [
    { key: "standard", minDays: 30, advanceMoment: "à la signature du contrat", steps: [
      { pct: 10, label: "à la réservation" },
      { pct: 50, label: "à la signature du contrat" },
      { pct: 40, label: "au plus tard 5 jours avant l'événement" }
    ] },
    { key: "short", minDays: 8, advanceMoment: "à la signature du contrat", steps: [
      { pct: 60, label: "à la signature du contrat" },
      { pct: 40, label: "au plus tard 5 jours avant l'événement" }
    ] },
    { key: "express", minDays: -Infinity, advanceMoment: "dès la confirmation du paiement", steps: [
      { pct: 100, label: "à la signature du contrat" }
    ] }
  ],
  cancellationStandard: [
    ["Dans les 48 h suivant la réservation, avant le contrat", "0 %"],
    ["Après 48 h, avant le contrat", "10 %"],
    ["30 jours ou plus avant l'événement", "30 %"],
    ["Entre 29 et 8 jours avant", "50 %"],
    ["Entre 7 jours et 72 h avant", "70 %"],
    ["Entre 72 h et 24 h avant", "90 %"],
    ["Moins de 24 h avant", "100 %"],
    ["Sur place ou client absent", "100 %"]
  ],
  cancellationExpress: [
    ["Avant le versement de l'avance", "0 %"],
    ["Après l'avance, plus de 24 h avant la livraison", "50 %"],
    ["Moins de 24 h avant la livraison", "100 %"],
    ["Sur place ou client absent", "100 %"]
  ],
  scoreThresholds: { full: 90, review: 60 },
  evaluationGrid: [
    ["Ponctualité", "Arrivée et installation terminée à l'heure convenue ; retard toléré : 30 min", 10],
    ["Personnel", "Nombre de personnes prévu présent, tenue convenue", 10],
    ["Quantités", "Portions, nombre d'articles, nombre de photos, etc. conformes au contrat", 15],
    ["Qualité et conformité", "Résultat conforme aux références validées (menu, thème, photos d'exemple)", 15],
    ["Matériel", "Équipements prévus fournis et en état de marche", 10],
    ["Durée", "Prestation assurée sur toute la durée convenue", 10],
    ["Hygiène et sécurité", "Respect du lieu, des règles d'hygiène et des consignes de sécurité", 5],
    ["Professionnalisme", "Comportement courtois et respectueux envers le client et les invités", 5],
    ["Communication", "Réponses et confirmations dans les délais avant et pendant l'événement", 5],
    ["Clôture", "Démontage, nettoyage, remise des livrables après l'événement (photos, vidéos) dans le délai prévu", 15]
  ]
};

export function getCommissionRate(plan) {
  return (PAYMENT_RULES.commissionByPlan[plan] ?? PAYMENT_RULES.commissionByPlan.free) / 100;
}
