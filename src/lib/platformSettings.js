// Parametres modifiables par l'administrateur (table platform_setting). Valeur par defaut = src/config/commerce.js.
import { base44 } from "@/api/apiClient";
import { WITHDRAWAL_FEE_FCFA } from "@/config/commerce";

export const WITHDRAWAL_FEE_KEY = "withdrawal_fee_fcfa";

export async function getWithdrawalFee() {
  try {
    const rows = await base44.entities.PlatformSetting.filter({ key: WITHDRAWAL_FEE_KEY });
    const v = Number(rows?.[0]?.value);
    return Number.isFinite(v) && v >= 0 ? v : WITHDRAWAL_FEE_FCFA;
  } catch (e) { return WITHDRAWAL_FEE_FCFA; }
}

export async function setWithdrawalFee(amount) {
  const rows = await base44.entities.PlatformSetting.filter({ key: WITHDRAWAL_FEE_KEY });
  if (rows?.[0]) return base44.entities.PlatformSetting.update(rows[0].id, { value: Number(amount) });
  return base44.entities.PlatformSetting.create({ key: WITHDRAWAL_FEE_KEY, value: Number(amount) });
}
