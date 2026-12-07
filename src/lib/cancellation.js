// Calcul d'une annulation (grille de la proposition finale). Ne touche pas a la base : voir CancelBookingDialog.
import { cancellationShare, commissionAmount, DEADLINES } from "@/config/commerce";

// by : 'client' | 'provider' | 'onsite_absent' | 'balance_unpaid'
export function computeCancellation({ by, total, paid, advance = 0, contractSigned, hoursSinceReservation = 0, hoursBeforeEvent = 0, express = false, commissionRate = 0 }) {
  const T = Number(total) || 0, P = Number(paid) || 0, A = Number(advance) || 0;
  if (by === "provider") {
    // Le prestataire annule : client rembourse a 100 %, le prestataire rend l'avance, commission a sa charge (aucune retenue au client)
    return { kind: "provider_cancel", ruleKey: "provider", label: "Annulation par le prestataire", share: 0, retained: 0, refund: P, commission: 0, advanceToRepay: A };
  }
  if (by === "balance_unpaid") {
    // Solde non paye a J-3 : le prestataire conserve tout ce qui a ete paye ; commission sur la part conservee
    return { kind: "balance_unpaid", ruleKey: "balance_unpaid", label: "Solde non payé à J-3 : le prestataire conserve ce qui a été payé", share: T > 0 ? P / T : 0, retained: P, refund: 0, commission: commissionAmount(P, commissionRate), advanceToRepay: 0 };
  }
  let rule;
  if (by === "onsite_absent") {
    rule = cancellationShare({ onSite: true });
  } else {
    rule = cancellationShare({ contractSigned, hoursSinceReservation, hoursBeforeEvent, express, advancePaid: A > 0 });
  }
  // La part conservee couvre toujours l'avance deja versee, sans depasser ce qui a ete paye
  let retained = Math.round(T * rule.share);
  retained = Math.min(P, Math.max(retained, rule.share > 0 ? A : 0));
  const refund = Math.max(0, P - retained);
  const commission = rule.share > 0 ? commissionAmount(retained, commissionRate) : 0; // payee par le prestataire sur la part conservee
  return { kind: by === "onsite_absent" ? "onsite_absent" : "client_cancel", ruleKey: rule.key, label: rule.label, share: rule.share, retained, refund, commission, advanceToRepay: 0 };
}

export const onsiteContestDeadline = () => new Date(Date.now() + DEADLINES.clientAbsentContestHours * 3600000).toISOString();
