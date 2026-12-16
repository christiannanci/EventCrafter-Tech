// Avance au prestataire a la signature du contrat (20 / 30 / 40 %), versee via le portefeuille (paiement a approuver par l'admin).
import { base44 } from "@/api/apiClient";
import { advanceRate, paymentPlan, DEADLINES } from "@/config/commerce";

export async function getAdvanceRateForProvider(providerId, express, fixedInstallmentPlan = false) {
  let verified = false, jobs = 0;
  try {
    const vp = await base44.entities.VendorProfile.filter({ user_id: providerId });
    verified = vp?.[0]?.verification_status === "verified";
    const done = await base44.entities.Booking.filter({ planner_id: providerId, status: "completed" });
    jobs = done?.length || 0;
  } catch (e) { /* on retombe sur le taux nouveau prestataire */ }
  return advanceRate({ verified, successfulJobs: jobs, express: fixedInstallmentPlan ? false : express });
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
  const contractTarget = booking.installment_plan === "10_50_40"
    ? Math.round(total * 0.60)
    : (plan.steps.find((s) => /contrat/i.test(s.label)) || plan.steps[0])?.target;
  const paid = Number(booking.paid_amount) || 0;
  if (!contractTarget || paid < contractTarget - 1) return null;
  if ((await advancePaidForContract(contract.id)) > 0) return null;
  const express = days <= DEADLINES.expressMaxDays;
  const rate = await getAdvanceRateForProvider(booking.planner_id, express, booking.installment_plan === '10_50_40');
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

// Litige gagne par le client : l'avance versee au prestataire doit etre rendue (compte suspendu jusqu'au remboursement).
export async function flagAdvanceRepayment(booking, reason = "Litige gagné par le client") {
  try {
    if (!booking) return null;
    const contracts = await base44.entities.Contract.filter({ booking_id: booking.id });
    const contract = contracts?.[0];
    if (!contract) return null;
    const advance = await advancePaidForContract(contract.id);
    if (advance <= 0) return null;
    const me = await base44.auth.me();
    const row = await base44.entities.BookingCancellation.create({
      booking_id: booking.id, contract_id: contract.id, kind: "dispute_client_win", actor_id: me.id,
      client_id: booking.created_by_id, provider_id: booking.planner_id,
      total: Number(contract.contract_amount || booking.total_amount) || 0, paid: Number(booking.paid_amount) || 0, advance,
      share: 0, retained: 0, refund: Number(booking.paid_amount) || 0, commission: 0, rule_key: "dispute_client_win",
      reason, advance_refund_due: true, status: "approved",
    });
    const vp = await base44.entities.VendorProfile.filter({ user_id: booking.planner_id });
    if (vp?.[0]) await base44.entities.VendorProfile.update(vp[0].id, { account_suspended: true });
    await base44.entities.Notification.create({
      user_id: booking.planner_id, title: "Avance à rembourser",
      message: `Le litige est en faveur du client : l'avance de ${advance.toLocaleString("fr-FR")} FCFA doit être remboursée. Votre compte est suspendu jusqu'au remboursement.`,
      type: "payment", link: "/VendorDashboard?tab=payments", is_read: false,
    });
    return row;
  } catch (e) { console.error("flagAdvanceRepayment", e); return null; }
}
