// Plan d'un prestataire -> taux de commission (voir src/config/commerce.js).
import { base44 } from "@/api/apiClient";
import { commissionRateForPlan, DEFAULT_PLAN } from "@/config/commerce";

const rank = { basic: 0, premium: 1, gold: 2 };
const best = (a, b) => (rank[b] > rank[a] ? b : a);

// vendorUserId = booking.planner_id (id utilisateur du prestataire)
export async function getVendorPlanCode(vendorUserId) {
  let code = DEFAULT_PLAN;
  if (!vendorUserId) return code;
  try {
    const vps = await base44.entities.VendorProfile.filter({ user_id: vendorUserId });
    const p = String(vps?.[0]?.plan || "").toLowerCase();
    if (rank[p] !== undefined) code = best(code, p);
  } catch (e) { /* profil non lisible : on continue */ }
  try {
    const ms = await base44.entities.Membership.filter({ user_id: vendorUserId });
    const now = new Date();
    (ms || []).forEach((m) => {
      if (m.status !== "active" || !m.end_date || new Date(m.end_date) <= now) return;
      const c = String(m.membership_type_code || "").toLowerCase();
      if (c.includes("gold")) code = best(code, "gold");
      else if (c.includes("premium")) code = best(code, "premium");
    });
  } catch (e) { /* abonnements non lisibles : le plan du profil suffit */ }
  return code;
}

export async function getVendorCommissionRate(vendorUserId) {
  return commissionRateForPlan(await getVendorPlanCode(vendorUserId));
}

// Taux a appliquer a un contrat : celui fige a la signature, sinon celui du plan actuel.
export async function commissionRateForContract(contract, vendorUserId) {
  const fixed = Number(contract?.commission_rate);
  if (contract && Number.isFinite(fixed) && fixed > 0) return fixed;
  return getVendorCommissionRate(vendorUserId || contract?.provider_account_id);
}
