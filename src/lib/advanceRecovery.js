// Avance a rembourser : repartit un versement entre les dettes d'avance d'un prestataire (plus ancienne d'abord).
// debts = lignes booking_cancellation { id, advance, advance_recovered } ; renvoie les prelevements et le reste a crediter.
export function planAdvanceRecovery(debts, amount) {
  let left = Math.max(0, Number(amount) || 0);
  const takes = [];
  for (const d of debts) {
    const due = Math.max(0, (Number(d.advance) || 0) - (Number(d.advance_recovered) || 0));
    const take = Math.min(due, left);
    if (take <= 0) continue;
    takes.push({ id: d.id, take, recovered: (Number(d.advance_recovered) || 0) + take, done: take >= due - 1 });
    left -= take;
  }
  return { takes, total: Math.max(0, Number(amount) - left) || 0, credit: left };
}
