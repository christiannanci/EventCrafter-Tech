// Coordonnees masquees tant que 10 % du prix n'est pas paye (proposition finale, regle anti-contournement).
import { CONTACT_UNLOCK_SHARE } from "@/config/commerce";

const MASK = "[coordonnées masquées]";
const TOKEN = "\uE000";
const PATTERNS = [
  /\b(?:wa\.me|whatsapp|telegram|t\.me|instagram|facebook|fb\.com)\S*/gi, // messageries / reseaux
  /\b(?:https?:\/\/|www\.)\S+/gi,                        // liens
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/g,                       // emails
  /(?:\+|00)?\d[\d\s().-]{7,}\d/g,                       // numeros de telephone
];

export function maskContacts(text) {
  if (!text) return text;
  return PATTERNS.reduce((t, re) => t.replace(re, TOKEN), String(text)).split(TOKEN).join(MASK).replace(/(\[coordonnées masquées\]\s*)+/g, MASK + " ");
}

// Les coordonnees sont debloquees si au moins 10 % du total de la reservation est paye.
export function contactsUnlocked(booking, user) {
  if (user?.role === "admin") return true;
  if (!booking) return false;
  const total = Number(booking.total_amount) || 0;
  const paid = Number(booking.paid_amount) || 0;
  if (["paid", "fully_paid"].includes(booking.payment_status)) return true;
  return total > 0 && paid >= total * CONTACT_UNLOCK_SHARE - 1;
}
