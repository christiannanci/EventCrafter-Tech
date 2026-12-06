// Avance au prestataire a la signature du contrat (20 / 30 / 40 %), versee via le portefeuille (paiement a approuver par l'admin).
import { base44 } from "@/api/apiClient";
import { advanceRate, paymentPlan, DEADLINES } from "@/config/commerce";

export async function getAdvanceRateForProvider(providerId, express) {
  let verified = false, jobs = 0;
  try {
    const vp = await base44.entities.VendorProfile.filter({ user_id: providerId });
    verified = vp?.[0]?.verification_status === "verified";
    const done = await base44.entities.Booking.filter({ planner_id: providerId, status: "completed" });
    jobs = done?.length || 0;
  } catch (e) { /* on retombe sur le taux nouveau prestataire */ }
  return advanceRate({ verified, successfulJobs: jobs, express });
}

// Somme des avances deja creees pour un contrat (hors refusees)
export async function advancePaidForContract(contractId) {
  try {
    const rows = await base44.entities.ProviderPayout.filter({ contract_id: contractId, payment_nature: "advance" });
    return (rows || []).filter((r) => r.transaction_status !== "rejected").reduce((s, r) => s + (Number(r.amount_paid) || 0), 0);
  } catch (e) { return 0; }
}

// Cree l'avance (une seule fois) quand le contrat est signe ET que la tranche du contrat est payee.
export async function ensureAdvance(booking, contract) {
  if (!booking || !contract || contract.status !== "signed") return null;
  const total = Number(contract.contract_amount || booking.total_amount) || 0;
  if (total <= 0) return null;
  const days = booking.event_date ? Math.ceil((new Date(booking.event_date).getTime() - Date.now()) / 86400000) : 30;
  const plan = paymentPlan({ total, paidAmount: 0, daysBeforeEvent: days });
  const contractStep = plan.steps.find((s) => /contrat/i.test(s.label)) || plan.steps[0];
  const paid = Number(booking.paid_amount) || 0;
  if (!contractStep || paid < contractStep.target - 1) return null;
  if ((await advancePaidForContract(contract.id)) > 0) return null;
  const express = days <= DEADLINES.expressMaxDays;
  const rate = await getAdvanceRateForProvider(booking.planner_id, express);
  const amount = Math.round(total * rate);
  if (amount <= 0) return null;
  const payout = await base44.entities.ProviderPayout.create({
    payment_code: `ADV-${Date.now()}`,
    invoice_id: "INV-MISSING",
    contract_id: contract.id,
    provider_id: booking.planner_id,
    payment_nature: "advance",
    amount_paid: amount,
    admin_fee: 0,
    remaining_amount: total - amount,
    payment_date: new Date().toISOString(),
    transaction_status: "pending_approval",
  });
  try {
    await base44.entities.Notification.create({
      user_id: booking.planner_id,
      title: "Avance en cours de versement",
      message: `Une avance de ${amount.toLocaleString()} FCFA (${Math.round(rate * 100)} %) va etre versee sur votre portefeuille pour vos achats.`,
      type: "payment", link: "/VendorDashboard?tab=payments", is_read: false,
    });
  } catch (e) { /* notification non bloquante */ }
  return payout;
}
