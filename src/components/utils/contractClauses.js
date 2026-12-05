// Genere les 10 articles obligatoires de chaque contrat a partir de la configuration unique.
import { base44 } from "@/api/apiClient";
import { PAYMENT_RULES as R } from "./paymentRules";

const ARTICLE_MARK = "Article 5 —";
const fcfa = (n) => Math.round(Number(n) || 0).toLocaleString("fr-FR") + " FCFA";
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "date à préciser");

function daysUntil(date) {
  if (!date) return Infinity;
  return Math.ceil((new Date(date) - new Date()) / 86400000);
}

export async function loadVendorTerms(plannerId) {
  const [profiles, completed] = await Promise.all([
    base44.entities.VendorProfile.filter({ user_id: plannerId }),
    base44.entities.Booking.filter({ planner_id: plannerId, status: "completed" })
  ]);
  const profile = profiles[0] || {};
  return {
    plan: profile.plan || "free",
    verified: profile.verification_status === "verified" && completed.length >= R.advance.verifiedMinCompleted
  };
}

export function computeTerms(amount, eventDate, vendorTerms) {
  const schedule = R.schedules.find((s) => daysUntil(eventDate) >= s.minDays);
  const express = schedule.key === "express";
  const verified = !!(vendorTerms && vendorTerms.verified);
  const plan = (vendorTerms && vendorTerms.plan) || "free";
  const advancePct = !verified ? R.advance.newVendor : express ? R.advance.expressVerified : R.advance.verified;
  return {
    schedule,
    express,
    advancePct,
    advanceAmount: Math.round((amount * advancePct) / 100),
    commissionPct: R.commissionByPlan[plan] ?? R.commissionByPlan.free,
    planLabel: R.planLabels[plan] || R.planLabels.free
  };
}

function balanceDueDate(eventDate, express) {
  if (!eventDate || express) return null;
  const d = new Date(eventDate);
  d.setDate(d.getDate() - R.balanceDaysBefore);
  return d.toISOString().slice(0, 10);
}

// Clauses calculees et enregistrees dans le contrat : les parties ne peuvent pas les modifier.
export function buildGeneratedClauses(contract, vendorTerms) {
  const amount = Number(contract.contract_amount) || 0;
  const t = computeTerms(amount, contract.delivery_date, vendorTerms);
  const schedule = t.schedule.steps.map((s) => s.pct + " % (" + fcfa((amount * s.pct) / 100) + ") " + s.label).join(" ; ");
  const grid = (t.express ? R.cancellationExpress : R.cancellationStandard)
    .map((row) => "- " + row[0] + " : le prestataire conserve " + row[1] + " du total")
    .join("\n");
  return {
    payment_terms: "Article 2 — Prix et échéancier. Le prix total est de " + fcfa(amount) + ". Le client paie sur le compte séquestre EventCrafter selon l'échéancier suivant : " + schedule + ". Le prestataire reçoit une avance de " + t.advancePct + " %, soit " + fcfa(t.advanceAmount) + ", " + t.schedule.advanceMoment + ". Le solde est versé après la prestation, selon l'article 4.",
    deposit_required: true,
    deposit_percentage: t.advancePct,
    deposit_amount: t.advanceAmount,
    balance_due_date: balanceDueDate(contract.delivery_date, t.express),
    commission_clause: "Article 5 — Commission. EventCrafter perçoit une commission de " + t.commissionPct + " % (plan " + t.planLabel + ") sur la somme effectivement versée au prestataire. Aucune commission n'est retenue au client lorsque le prestataire est reconnu en faute.",
    cancellation_terms: "Article 6 — Annulation. En cas d'annulation, la grille d'annulation EventCrafter " + (t.express ? "express" : "standard") + " en vigueur à la date de signature s'applique :\n" + grid + "\nSi le prestataire annule, le client est remboursé à 100 % et le prestataire restitue l'avance.\n\nArticle 7 — Client absent ou annulation sur place. Si le prestataire se présente à l'heure et au lieu convenus et que le client est absent ou refuse la prestation, le prestataire déclare l'incident dans l'application après " + R.noShowWaitMinutes + " minutes d'attente. Sans contestation fondée du client sous " + R.noShowContestHours + " h, 100 % du prix, moins la commission, est versé au prestataire.",
    jurisdiction_clause: "Article 8 — Litiges. Tout litige est soumis à EventCrafter, qui décide sous " + R.disputeDecisionDays + " jours ouvrés sur la base du contrat, du code, des photos, du check-in et des messages échangés dans l'application, et peut faire appel à un constat de terrain."
  };
}

function splitArticle(text) {
  const m = /^(Article \d+ — [^.]+\.)\s*([\s\S]*)$/.exec(text);
  return m ? { title: m[1], body: m[2] } : { title: "", body: text };
}

export function buildContractArticles(contract, providerName, clientName) {
  if (!(contract.commission_clause || "").startsWith(ARTICLE_MARK)) {
    return {
      articles: [
        { title: "Commission plateforme", body: contract.commission_clause || "" },
        { title: "Responsabilités et annulation", body: contract.cancellation_terms || "" },
        { title: "Juridiction compétente", body: contract.jurisdiction_clause || "" }
      ],
      annex: []
    };
  }
  const s = R.scoreThresholds;
  const texts = [
    "Article 1 — Objet et livrables. Le prestataire " + providerName + " s'engage à fournir au client " + clientName + " la prestation convenue le " + fmtDate(contract.delivery_date) + ", au lieu suivant : " + (contract.delivery_address || "adresse à préciser") + ". Les livrables sont : " + (contract.quantity || 1) + " " + (contract.negotiated_unit_measure || "unité(s)") + " au prix unitaire de " + fcfa(contract.negotiated_unit_price) + " (quantités, personnel, matériel et durée selon la réservation et l'annexe).",
    contract.payment_terms,
    "Article 3 — Preuve de la prestation. Le prestataire effectue un check-in GPS à son arrivée, prend au moins " + R.minProofPhotos + " photos dans l'application et saisit le code à 6 chiffres remis par le client une fois le service rendu.",
    "Article 4 — Grille d'évaluation. La prestation est évaluée selon la grille de 10 points annexée au présent contrat. Le client la remplit dans les " + R.evaluationHours + " h suivant l'événement ; à défaut, le score est de 100 %. Score de " + s.full + " % ou plus : paiement intégral. De " + s.review + " % à " + (s.full - 1) + " % : paiement proportionnel, le reste étant remboursé au client. Moins de " + s.review + " % : litige examiné par EventCrafter. Toute note inférieure doit être justifiée par une preuve ; le prestataire peut contester sous " + R.contestHours + " h.",
    contract.commission_clause,
    contract.cancellation_terms,
    contract.jurisdiction_clause,
    "Article 9 — Paiement hors plateforme. Tout paiement effectué en dehors d'EventCrafter n'est couvert ni par le séquestre ni par les présentes garanties.",
    "Article 10 — Force majeure. En cas de force majeure prouvée (décès, catastrophe), l'événement est reporté sans frais ; à défaut, le prestataire conserve uniquement l'avance."
  ];
  const articles = texts.flatMap((txt) => (txt || "").split("\n\n")).filter(Boolean).map(splitArticle);
  const annex = R.evaluationGrid.map((row, i) => (i + 1) + ". " + row[0] + " — " + row[1] + " (" + row[2] + " %)");
  return { articles, annex };
}

export const ANNEX_NOTE = "Notation : conforme = 100 % du poids, partiel = 50 %, non conforme = 0 %.";

export function contractArticlesHtml(contract, providerName, clientName) {
  const { articles, annex } = buildContractArticles(contract, providerName, clientName);
  const parts = articles.map((a) => '<p class="legal" style="margin-top:10px"><strong>' + a.title + "</strong> " + a.body + "</p>");
  if (annex.length) {
    parts.push('<p class="legal" style="margin-top:10px"><strong>Annexe — Grille d\'évaluation (10 points)</strong>\n' + annex.join("\n") + "\n" + ANNEX_NOTE + "</p>");
  }
  return parts.join("");
}
