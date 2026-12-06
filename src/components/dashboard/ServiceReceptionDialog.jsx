import React, { useState, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/apiClient";
import { SendEmail } from "@/api/integrations";
import { commissionAmount, GRID_POINTS, GRID_LEVELS, GRID_THRESHOLDS, DEADLINES, gridScore, payoutShareFromScore } from "@/config/commerce";
import { commissionRateForContract } from "@/lib/vendorPlan";
import { advancePaidForContract } from "@/lib/advance";
import { UploadFile } from "@/api/integrations";
import { Loader2, AlertTriangle, Clock } from "lucide-react";

const LEVEL_LABEL = { conforme: "Conforme (100 %)", partiel: "Partiel (50 %)", non_conforme: "Non conforme (0 %)" };
const pct = (x) => `${Math.round(x * 1000) / 10} %`;

export default function ServiceReceptionDialog({ booking, open, onOpenChange, onSuccess }) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [contract, setContract] = useState(null);
    const [levels, setLevels] = useState({});
    const [observations, setObservations] = useState("");
    const [proofFile, setProofFile] = useState(null);
    const [proof, setProof] = useState(null);

    useEffect(() => {
        const fetchContract = async () => {
            if (booking && open) {
                const contracts = await base44.entities.Contract.filter({ booking_id: booking.id });
                if (contracts && contracts.length > 0) setContract(contracts[0]);
                try { const p = await base44.entities.ServiceProof.filter({ booking_id: booking.id }); setProof(p?.[0] || null); } catch (e) { /* table absente */ }
            }
        };
        fetchContract();
    }, [booking, open]);

    const score = useMemo(() => gridScore(levels), [levels]);
    const share = payoutShareFromScore(score);
    const total = Number(contract?.contract_amount || booking?.total_amount || 0);
    // Delai de 72 h : au-dela, la grille est fermee (validee a 100 %). Depart = validation du code, sinon date de l'evenement.
    const gridStart = proof?.code_verified_at || booking?.event_date;
    const gridClosed = !!gridStart && (Date.now() - new Date(gridStart).getTime()) > DEADLINES.gridFillHours * 3600000;
    const needsJustification = GRID_POINTS.some((p) => (levels[p.key] || "conforme") !== "conforme");

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!contract) {
            toast({ title: "Erreur", description: "Aucun contrat trouvé pour cette réservation.", variant: "destructive" });
            return;
        }
        if (gridClosed) {
            toast({ title: "Délai dépassé", description: `Au-delà de ${DEADLINES.gridFillHours} h, la prestation est validée à 100 %.`, variant: "destructive" });
            return;
        }
        if (needsJustification && observations.trim().length < 10) {
            toast({ title: "Justification requise", description: "Toute note inférieure doit être justifiée (description ou preuve).", variant: "destructive" });
            return;
        }

        setLoading(true);
        try {
            let proofUrl = "";
            if (proofFile) { try { proofUrl = (await UploadFile({ file: proofFile })).file_url; } catch (e) { /* preuve photo facultative si message present */ } }
            const gridLines = GRID_POINTS.map((p) => `${p.n}. ${p.label} : ${LEVEL_LABEL[levels[p.key] || "conforme"]}`).join("\n");
            const fullObs = `${observations.trim()}${proofUrl ? `\nPreuve photo : ${proofUrl}` : ""}\n\n[Grille d'évaluation - score ${pct(score)}]\n${gridLines}`.trim();
            const dispute = share === null;
            const reception = await base44.entities.ServiceReception.create({
                contract_id: contract.id,
                booking_id: booking.id,
                reception_date: new Date().toISOString(),
                reception_type: share === 1 ? "complete" : "partial",
                client_satisfied: share === 1,
                observations: fullObs,
                payment_authorized: !dispute,
                payment_quota: dispute ? 0 : Math.round(share * 100),
                dispute_opened: dispute,
            });

            if (dispute) {
                await base44.entities.Booking.update(booking.id, { status: 'disputed' });
                await base44.entities.Dispute.create({
                    dispute_code: `LIT-${Date.now()}`,
                    booking_id: booking.id,
                    contract_id: contract.id,
                    reception_id: reception.id,
                    nature: "client_dissatisfaction",
                    initiator: "client",
                    description: `Score de la grille : ${pct(score)} (< ${pct(GRID_THRESHOLDS.proportional)}). ${fullObs}`,
                    is_resolved: false,
                    is_closed: false,
                });
                toast({ title: "Litige ouvert automatiquement", description: `Score inférieur à ${pct(GRID_THRESHOLDS.proportional)} : EventCrafter examine le dossier.` });
            } else {
                await base44.entities.Booking.update(booking.id, { status: 'completed' });
                const base = Math.round(total * share);
                const commissionRate = await commissionRateForContract(contract, booking.planner_id);
                const commission = commissionAmount(base, commissionRate);
                const advancePaid = await advancePaidForContract(contract.id);
                // La commission est prelevee une seule fois, au versement final ; l'avance deja versee est deduite
                const netAmount = Math.max(0, base - commission - advancePaid);
                const refund = total - base;

                const invoices = await base44.entities.Invoice.filter({ booking_id: booking.id });
                const invoiceId = invoices.length > 0 ? invoices[0].id : "INV-MISSING";
                await base44.entities.ProviderPayout.create({
                    payment_code: `PAY-${Date.now()}`,
                    invoice_id: invoiceId,
                    reception_id: reception.id,
                    contract_id: contract.id,
                    provider_id: booking.planner_id,
                    payment_nature: share === 1 ? 'total' : 'partial',
                    amount_paid: netAmount,
                    admin_fee: commission,
                    remaining_amount: refund,
                    payment_date: new Date().toISOString(),
                    transaction_status: 'pending_approval',
                });

                try {
                    const allUsers = await base44.entities.User.list();
                    const admins = allUsers.filter(u => u.role === 'admin');
                    for (const admin of admins) {
                        await SendEmail({
                            to: admin.email,
                            subject: "Nouvelle demande de paiement en attente d'approbation",
                            body: `Bonjour ${admin.full_name},\n\nContrat ${contract.contract_number} : score de la grille ${pct(score)}.\nVersement au prestataire : ${netAmount.toLocaleString()} FCFA (commission ${commission.toLocaleString()} FCFA).` +
                                (refund > 0 ? `\nA rembourser au client : ${refund.toLocaleString()} FCFA.` : "") +
                                `\n\nMerci de traiter la demande dans le tableau de bord administrateur.`,
                        });
                    }
                } catch (err) {
                    console.error("Failed to email admin", err);
                }
                toast({ title: share === 1 ? "Service validé" : "Paiement proportionnel", description: "Demande de paiement envoyée à l'administration pour approbation." });
            }

            if (onSuccess) onSuccess();
            onOpenChange(false);
        } catch (error) {
            console.error("Reception failed", error);
            toast({ title: "Erreur", description: "Échec de la soumission de la réception.", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Évaluation de la prestation</DialogTitle>
                    <DialogDescription>
                        Contrat n°{contract?.contract_number || '...'} - remplissez la grille dans les {DEADLINES.gridFillHours} h suivant l'événement ; sans réponse, le score est de 100 %.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 py-2">
                    <div className="space-y-2">
                        {GRID_POINTS.map((p) => (
                            <div key={p.key} className="flex items-center justify-between gap-3 border rounded-md p-2">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">{p.n}. {p.label} <span className="text-stone-400">({Math.round(p.weight * 100)} %)</span></p>
                                    <p className="text-xs text-stone-500">{p.check}</p>
                                </div>
                                <Select value={levels[p.key] || "conforme"} onValueChange={(v) => setLevels((l) => ({ ...l, [p.key]: v }))}>
                                    <SelectTrigger className="w-44 shrink-0"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {Object.keys(GRID_LEVELS).map((k) => (<SelectItem key={k} value={k}>{LEVEL_LABEL[k]}</SelectItem>))}
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                    </div>

                    <div className={`p-3 rounded-lg border text-sm ${share === null ? "bg-red-50 border-red-200" : share === 1 ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}>
                        <p className="font-bold">Score : {pct(score)}</p>
                        {share === null ? (
                            <p className="text-red-600 flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Moins de {pct(GRID_THRESHOLDS.proportional)} : un litige sera ouvert automatiquement et les fonds restent bloqués.</p>
                        ) : (
                            <p>Versement au prestataire : {Math.round(total * share).toLocaleString()} FCFA (avant commission){share < 1 ? ` - remboursement client : ${(total - Math.round(total * share)).toLocaleString()} FCFA` : ""}.</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label>Justification / preuves {needsJustification && <span className="text-red-500">(obligatoire)</span>}</Label>
                        <Textarea
                            placeholder="Décrivez ce qui n'était pas conforme (le prestataire pourra contester sous 48 h)..."
                            value={observations}
                            onChange={e => setObservations(e.target.value)}
                        />
                        {needsJustification && (
                            <div className="text-xs text-stone-500">
                                Photo comme preuve (facultative si votre message est précis) :
                                <input type="file" accept="image/*" className="ml-2" onChange={(e) => setProofFile(e.target.files?.[0] || null)} />
                            </div>
                        )}
                    </div>
                    {gridClosed && (
                        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 flex items-center gap-2">
                            <Clock className="w-4 h-4" /> Le délai de {DEADLINES.gridFillHours} h est dépassé : la prestation est validée à 100 % automatiquement.
                        </p>
                    )}

                    <DialogFooter>
                        <Button type="submit" disabled={loading || !contract || gridClosed} className={share === null ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}>
                            {loading ? <Loader2 className="animate-spin mr-2" /> : share === null ? "Soumettre (litige)" : "Valider l'évaluation"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
