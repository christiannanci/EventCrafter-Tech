// Clauses ajoutees automatiquement a chaque contrat (modele de la proposition finale).
// Les taux et delais viennent de src/config/commerce.js : ne jamais les ecrire en dur ici.
import { formatPercent, commissionRateForPlan, MIN_PROOF_PHOTOS } from "@/config/commerce";

const PLAN_LABEL = { basic: "Basic", premium: "Premium", gold: "Gold" };

// Article 5 - Commission (remplace l'ancienne clause "COMMISSION PLATEFORME")
export function articleCommission({ rate, plan }) {
  return (
    `Article 5 - Commission.\n` +
    `EventCrafter percoit une commission de ${formatPercent(Number(rate) > 0 ? Number(rate) : commissionRateForPlan(plan))} (plan ${PLAN_LABEL[plan] || "Basic"}) sur la somme effectivement versee au prestataire. ` +
    `Aucune commission n'est retenue au client lorsque le prestataire est reconnu en faute.`
  );
}

// ---------- Contrat complet : 10 articles + annexe (modele de la proposition finale) ----------
import { ADVANCE, DEADLINES, GRID_POINTS, GRID_THRESHOLDS, CANCEL_STANDARD, CANCEL_EXPRESS, advanceRate, paymentSchedule } from "@/config/commerce";

const fcfa = (n) => `${Math.round(Number(n) || 0).toLocaleString("fr-FR")} FCFA`;
const pct = (x) => `${Math.round(x * 100)} %`;
const fmt = (v, d = "a preciser") => (v === undefined || v === null || String(v).trim() === "" ? d : v);

function daysUntil(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return 30;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export function echeancierText(daysBefore) {
  const s = paymentSchedule(daysBefore);
  if (s.mode === "express" || s.mode === "urgent") return "paiement integral a la signature du contrat (reservation express ou urgente)";
  if (s.mode === "standard_court") return `${pct(s.contract)} a la signature du contrat, puis ${pct(s.balance)} au plus tard ${DEADLINES.balanceDueDaysBefore} jours avant l'evenement`;
  return `${pct(s.reservation)} a la reservation, ${pct(s.contract)} a la signature du contrat, puis ${pct(s.balance)} au plus tard ${DEADLINES.balanceDueDaysBefore} jours avant l'evenement`;
}

function cancelText(express) {
  const list = express ? CANCEL_EXPRESS : CANCEL_STANDARD;
  return list.map((r) => `${r.label} : ${pct(r.share)} du prix conserve par le prestataire`).join(" ; ");
}

// Annexe : grille de 10 points avec les valeurs propres au contrat
export function gridAnnex(values = {}) {
  const lines = GRID_POINTS.map(
    (p) => `${p.n}. ${p.label} (${pct(p.weight)}) - ${p.check}${values[p.key] ? ` [valeur du contrat : ${values[p.key]}]` : ""}`
  );
  return (
    "Annexe - Grille d'evaluation de la prestation (10 points)\n" +
    lines.join("\n") +
    `\nNiveaux : conforme = 100 % du point, partiel = 50 %, non conforme = 0 %. Score >= ${pct(GRID_THRESHOLDS.full)} : paiement integral ; ${pct(GRID_THRESHOLDS.proportional)} a ${pct(GRID_THRESHOLDS.full - 0.01)} : paiement proportionnel ; < ${pct(GRID_THRESHOLDS.proportional)} : litige.`
  );
}

// Retourne { payment_terms, cancellation_terms, commission_clause } a stocker dans le contrat
export function buildContractClauses(c = {}) {
  const express = daysUntil(c.delivery_date) <= DEADLINES.expressMaxDays;
  const total = Number(c.contract_amount) || (Number(c.negotiated_unit_price) || 0) * (Number(c.quantity) || 1);
  const advRate = c.advance_rate ?? advanceRate({ verified: !!c.provider_verified, successfulJobs: c.provider_successful_jobs || 0, express });
  const schedule = echeancierText(daysUntil(c.delivery_date));
  const art1 =
    `Article 1 - Objet et livrables.\nLe prestataire ${fmt(c.provider_name)} s'engage a fournir au client ${fmt(c.client_name)} la prestation "${fmt(c.service_type, "prestation convenue")}" le ${fmt(c.delivery_date)}${c.event_time ? ` a ${c.event_time}` : ""}, au lieu suivant : ${fmt(c.delivery_address)}. Les livrables sont : ${fmt(c.deliverables, "voir la reservation (quantites, personnel, materiel, duree)")}.` +
    (c.sample_date ? ` Les photos de l'echantillon valide le ${c.sample_date} constituent la reference de qualite.` : "");
  const art2 =
    `Article 2 - Prix et echeancier.\nLe prix total est de ${fcfa(total)}. Le client paie sur le compte sequestre EventCrafter selon l'echeancier suivant : ${schedule}. Le prestataire recoit une avance de ${pct(advRate)}, soit ${fcfa(total * advRate)}, a la signature du contrat. Le solde est verse apres la prestation, selon l'article 4.`;
  const art3 =
    `Article 3 - Preuve de la prestation.\nLe prestataire effectue un check-in GPS a son arrivee, prend au moins ${MIN_PROOF_PHOTOS} photos directement dans l'application pendant la prestation et saisit le code a 6 chiffres remis par le client une fois le service rendu.`;
  const art4 =
    `Article 4 - Grille d'evaluation.\nLa prestation est evaluee selon la grille de 10 points annexee au present contrat. Le client la remplit dans les ${DEADLINES.gridFillHours} h suivant l'evenement ; a defaut, le score est de 100 %. Score de ${pct(GRID_THRESHOLDS.full)} ou plus : paiement integral. De ${pct(GRID_THRESHOLDS.proportional)} a ${pct(GRID_THRESHOLDS.full - 0.01)} : paiement proportionnel, le reste etant rembourse au client. Moins de ${pct(GRID_THRESHOLDS.proportional)} : litige examine par EventCrafter. Toute note inferieure doit etre justifiee par une preuve ; le prestataire peut contester sous ${DEADLINES.vendorContestHours} h.`;
  const art5 = articleCommission({ rate: c.commission_rate, plan: c.plan_code });
  const art6 =
    `Article 6 - Annulation.\nEn cas d'annulation, la grille d'annulation EventCrafter en vigueur a la date de signature s'applique (${express ? "grille express" : "grille standard"}) : ${cancelText(express)}. Si le prestataire annule, le client est rembourse a 100 % et le prestataire restitue l'avance.`;
  const art7 =
    `Article 7 - Client absent ou annulation sur place.\nSi le prestataire se presente a l'heure et au lieu convenus et que le client est absent ou refuse la prestation, le prestataire declare l'incident dans l'application apres ${DEADLINES.clientAbsentWaitMinutes} minutes d'attente. Sans contestation fondee du client sous ${DEADLINES.clientAbsentContestHours} h, 100 % du prix, moins la commission, est verse au prestataire.`;
  const art8 =
    `Article 8 - Litiges.\nTout litige est soumis a EventCrafter, qui decide sous ${DEADLINES.disputeDecisionBusinessDays} jours ouvres sur la base du contrat, du code, des photos, du check-in et des messages echanges dans l'application, et peut faire appel a un constat de terrain.`;
  const art9 =
    "Article 9 - Paiement hors plateforme.\nTout paiement effectue en dehors d'EventCrafter n'est couvert ni par le sequestre ni par les presentes garanties.";
  const art10 =
    "Article 10 - Force majeure.\nEn cas de force majeure prouvee (deces, catastrophe), l'evenement est reporte sans frais ; a defaut, le prestataire conserve uniquement l'avance.";
  return {
    payment_terms: `Echeancier : ${schedule}. Avance au prestataire : ${pct(advRate)}. Solde libere selon la grille d'evaluation (article 4).`,
    cancellation_terms: [art1, art2, art3, art4, art5, art6, art7, art8, art9, art10, gridAnnex(c.grid_values)].join("\n\n"),
    commission_clause: "",
  };
}
