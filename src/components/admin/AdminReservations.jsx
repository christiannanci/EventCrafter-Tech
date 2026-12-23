import { paymentPlan } from "@/config/commerce";
import { SecureLink } from '@/components/SecureFile';
import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/apiClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, Clock3, FileText, RefreshCw } from "lucide-react";

const money = value => (Number(value) || 0).toLocaleString("fr-FR") + " FCFA";
const dateLabel = booking => {
  if (!booking?.event_date) return "Date non renseignée";
  const date = new Date(booking.event_date + "T" + (booking.event_time || "00:00") + ":00");
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(date);
};

export default function AdminReservations() {
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [proofs, setProofs] = useState([]);
  const [users, setUsers] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [bookingRows, serviceRows, proofRows, userRows, contractRows, payoutRows] = await Promise.all([
        base44.entities.Booking.list("-created_date"),
        base44.entities.Service.list(),
        base44.entities.PaymentProof.list("-created_date"),
        base44.entities.User.list(),
        base44.entities.Contract.list(),
        base44.entities.ProviderPayout.list()
      ]);
      setBookings(bookingRows || []);
      setServices(serviceRows || []);
      setProofs(proofRows || []);
      setUsers(userRows || []);
      setContracts(contractRows || []);
      setPayouts(payoutRows || []);
    } catch (error) {
      console.error("Chargement des réservations impossible", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  const serviceById = useMemo(() => new Map(services.map(item => [item.id, item])), [services]);
  const userById = useMemo(() => new Map(users.map(item => [item.id, item])), [users]);

  if (loading) return <div className="p-8 text-center text-stone-500">Chargement des réservations…</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold text-stone-900">Réservations</h2><p className="text-sm text-stone-500">Clients, services, échéances et justificatifs de paiement.</p></div>
        <Button variant="outline" onClick={load}><RefreshCw className="w-4 h-4 mr-2" />Actualiser</Button>
      </div>
      {bookings.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-stone-500">Aucune réservation enregistrée pour le moment.</CardContent></Card>
      ) : bookings.map(booking => {
        const service = serviceById.get(booking.service_id);
        const client = userById.get(booking.created_by_id);
        const relatedProofs = proofs.filter(proof => proof.booking_id === booking.id);
        const paid = Number(booking.paid_amount) || 0;
        const bookingContracts = contracts.filter(contract => contract.booking_id === booking.id);
        const contractIds = bookingContracts.map(contract => contract.id);
        const approvedPayouts = payouts.filter(payout => contractIds.includes(payout.contract_id) && payout.transaction_status === 'approved' && payout.payment_nature !== 'withdrawal');
        const released = approvedPayouts.reduce((sum, payout) => sum + (Number(payout.amount_paid) || 0), 0);
        const commission = approvedPayouts.reduce((sum, payout) => sum + (Number(payout.admin_fee) || 0), 0);
        const escrow = Math.max(0, paid - released - commission);
        const total = Number(booking.total_amount) || 0;
        const nextStep = paymentPlan({ total, paidAmount: paid, daysBeforeEvent: booking.event_date ? Math.ceil((new Date(booking.event_date).getTime() - Date.now()) / 86400000) : 30 }).next;
        const nextMilestone = nextStep ? `${nextStep.label} : ${Math.round(nextStep.share * 100)} %` : "Paiement complet";
        return (
          <Card key={booking.id}>
            <CardHeader className="pb-3">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div><CardTitle className="text-lg">{booking.service_title || service?.title || "Service indisponible"}</CardTitle><p className="text-sm text-stone-500 mt-1">Réservation #{booking.booking_code || String(booking.id).slice(0, 8)}</p></div>
                <Badge variant={booking.payment_status === "fully_paid" ? "default" : "secondary"}>{booking.payment_status || booking.status || "En attente"}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div><p className="text-stone-400">Client</p><p className="font-semibold">{booking.client_name || client?.full_name || client?.email || "Client"}</p></div>
                <div><p className="text-stone-400">Date de l’événement</p><p className="font-semibold flex items-center gap-1"><CalendarDays className="w-4 h-4" />{dateLabel(booking)}</p></div>
                <div><p className="text-stone-400">Heure</p><p className="font-semibold flex items-center gap-1"><Clock3 className="w-4 h-4" />{booking.event_time || "Non renseignée"}</p></div>
                <div><p className="text-stone-400">Montant du service</p><p className="font-semibold">{money(total)}</p></div>
              </div>
              <div className="rounded-lg bg-stone-50 p-3 text-sm"><p className="text-stone-500">Prochaine étape</p><p className="font-semibold">{nextMilestone}</p></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border p-3 text-sm">
                <div><p className="text-stone-500">Payé par le client</p><p className="font-bold">{money(paid)}</p></div>
                <div><p className="text-stone-500">Conservé en séquestre</p><p className="font-bold text-amber-700">{money(escrow)}</p></div>
                <div><p className="text-stone-500">Versé au prestataire</p><p className="font-bold text-emerald-700">{money(released)}</p></div>
                <div><p className="text-stone-500">Commission prélevée</p><p className="font-bold">{money(commission)}</p></div>
              </div>
              <div>
                <h3 className="font-semibold text-sm mb-2">Preuves de paiement ({relatedProofs.length})</h3>
                {relatedProofs.length === 0 ? <p className="text-sm text-stone-400">Aucun justificatif transmis.</p> : <div className="space-y-2">
                  {relatedProofs.map(proof => (
                    <div key={proof.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border rounded-lg p-3">
                      <div className="text-sm"><p className="font-medium">{proof.installment_label || (proof.installment_number ? "Échéance " + proof.installment_number + "/3" : "Paiement")} · {money(proof.amount)}</p><p className="text-stone-500">{proof.proof_code} · {proof.payment_method || "Méthode inconnue"} · {proof.status || "En attente"}</p></div>
                      {proof.proof_image_url && <SecureLink href={proof.proof_image_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-rose-600 hover:underline"><FileText className="w-4 h-4 mr-1" />Voir le justificatif</SecureLink>}
                    </div>
                  ))}
                </div>}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
