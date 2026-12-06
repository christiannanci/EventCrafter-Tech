// Clauses ajoutees automatiquement a chaque contrat (modele de la proposition finale).
// Les taux et delais viennent de src/config/commerce.js : ne jamais les ecrire en dur ici.
import { formatPercent } from "@/config/commerce";

const PLAN_LABEL = { basic: "Basic", premium: "Premium", gold: "Gold" };

// Article 5 - Commission (remplace l'ancienne clause "COMMISSION PLATEFORME")
export function articleCommission({ rate, plan }) {
  return (
    `Article 5 - Commission.\n` +
    `EventCrafter percoit une commission de ${formatPercent(rate)} (plan ${PLAN_LABEL[plan] || "Basic"}) sur la somme effectivement versee au prestataire. ` +
    `Aucune commission n'est retenue au client lorsque le prestataire est reconnu en faute.`
  );
}
