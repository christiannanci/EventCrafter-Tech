import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { base44 } from "@/api/apiClient";
import { SendEmail, UploadFile } from "@/api/integrations";
import { CreditCard, Loader2, CheckCircle2, Smartphone, ShieldCheck, Landmark, Copy } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { NotificationService } from '@/components/NotificationService';
import { paymentPlan, REPEAT_ONSITE_LIMIT } from '@/config/commerce';

const MTN_MOMO_NUMBER = "670 93 43 78";
const BANK_ACCOUNT_NUMBER = "06401341228";

export default function PaymentModal({ booking, invoice, onPaymentComplete, label = "Proceed to Payment", open, onOpenChange, amountOverride, proofPrefix = 'PROOF' }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState({ title: "", description: "" });
  const { toast } = useToast();

  const [activeMethod, setActiveMethod] = useState("orange");
  const [proofImage, setProofImage] = useState(null);
  const [proofMimeType, setProofMimeType] = useState("");
  const [proofFileName, setProofFileName] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [contractSigned, setContractSigned] = useState(false);

  useEffect(() => {
    setContractSigned(false);
    if (!isOpen || !booking?.id || booking?.installment_plan !== '10_50_40') return;
    base44.entities.Contract.filter({ booking_id: booking.id })
      .then(rows => setContractSigned((rows || []).some(row => row.status === 'signed')))
      .catch(error => console.error('Impossible de vérifier la signature du contrat', error));
  }, [isOpen, booking?.id, booking?.installment_plan]);

  // Client qui a annule plusieurs fois sur place : 100 % a la reservation
  const [repeatOffender, setRepeatOffender] = useState(false);
  useEffect(() => {
    if (!isOpen || !booking?.created_by_id || invoice || amountOverride) return;
    base44.entities.BookingCancellation.filter({ client_id: booking.created_by_id, kind: 'onsite_absent' })
      .then((rows) => setRepeatOffender((rows || []).filter((r) => ['approved', 'settled'].includes(r.status)).length >= REPEAT_ONSITE_LIMIT))
      .catch(() => {});
  }, [isOpen, booking?.created_by_id]);

  // Reservation : on paie la prochaine tranche (10 / 50 / 40 selon le delai avant l'evenement)
  const plan = !invoice && booking && !amountOverride
    ? paymentPlan({
        forceFull: repeatOffender,
        total: booking.total_amount,
        paidAmount: booking.paid_amount || 0,
        daysBeforeEvent: booking.event_date ? Math.ceil((new Date(booking.event_date).getTime() - Date.now()) / 86400000) : 30,
      })
    : null;
  const fixedInstallment = !invoice && !amountOverride && booking?.installment_plan === '10_50_40';
  const fixedTotal = Number(booking?.total_amount) || 0;
  const fixedPaid = Number(booking?.paid_amount) || 0;
  const firstTarget = Math.round(fixedTotal * 0.10);
  const secondTarget = Math.round(fixedTotal * 0.60);
  const fixedCandidate = fixedPaid < firstTarget - 1 ? 1 : fixedPaid < secondTarget - 1 ? 2 : fixedPaid < fixedTotal - 1 ? 3 : null;
  const fixedNext = fixedCandidate === 2 && !contractSigned ? null : fixedCandidate;
  const amountToPay = amountOverride ?? (invoice ? invoice.amount : fixedInstallment ? (fixedNext === 1 ? firstTarget - fixedPaid : fixedNext === 2 ? secondTarget - fixedPaid : fixedNext === 3 ? fixedTotal - fixedPaid : 0) : (plan?.next ? plan.next.amount : booking.total_amount));
  const installmentNumber = fixedInstallment ? fixedNext : null;
  const installmentLabel = fixedInstallment ? (fixedNext === 1 ? 'Réservation (10 %)' : fixedNext === 2 ? 'Contrat signé (50 %)' : fixedNext === 3 ? 'Solde avant J-5 (40 %)' : 'En attente de signature du contrat') : null;

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copié !", description: `${label} copié dans le presse-papier` });
  };

  const handleProofUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const allowed = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!allowed || file.size > 10 * 1024 * 1024) {
      toast({ title: "Fichier non valide", description: "Choisissez une image ou un PDF de 10 Mo maximum.", variant: "destructive" });
      e.target.value = "";
      return;
    }

    setUploadingProof(true);
    try {
      const { file_url } = await UploadFile({ file });
      setProofImage(file_url);
      setProofMimeType(file.type);
      setProofFileName(file.name);
      toast({ title: "Preuve téléchargée", description: "Votre justificatif est enregistré." });
    } catch (error) {
      toast({
        title: "Erreur de téléchargement",
        description: "L'image n'a pas pu être téléchargée. Réessayez.",
        variant: "destructive"
      });
    } finally {
      setUploadingProof(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const currentUser = await base44.auth.me();

      if (!proofImage) {
        toast({
          title: "Preuve requise",
          description: "Veuillez télécharger une preuve de paiement",
          variant: "destructive"
        });
        setLoading(false);
        return;
      }

      try {
        const proofCode = `${proofPrefix}-${Date.now()}`;

        const proofData = {
          proof_code: proofCode,
          user_id: currentUser.id,
          amount: Number(amountToPay),
          payment_method: activeMethod === "mtn" ? "mtn_momo" : activeMethod === "bank" ? "bank_transfer" : "orange_momo",
          proof_image_url: proofImage,
          proof_file_type: proofMimeType,
          installment_number: installmentNumber,
          installment_label: installmentLabel,
          phone_number: "",
          status: 'pending'
        };

        if (booking?.id) proofData.booking_id = booking.id;
        if (invoice?.id) proofData.invoice_id = invoice.id;
        if (invoice?.membership_id) proofData.membership_id = invoice.membership_id;

        await base44.entities.PaymentProof.create(proofData);
        if (booking?.id) {
          await base44.entities.Booking.update(booking.id, { payment_status: 'proof_pending' });
        }

        const allUsers = await base44.entities.User.list();
        const adminUsers = allUsers.filter(u => u.role === 'admin');

        const methodLabel = activeMethod === "mtn" ? "MTN Mobile Money" : activeMethod === "bank" ? "Virement bancaire" : "Orange Money";
        const reservationContext = booking ? `Réservation de ${booking.service_title || 'service'} — client : ${booking.client_name || currentUser.full_name || currentUser.email}. ` : '';
        const stageContext = installmentLabel ? `Échéance ${installmentNumber}/3 : ${installmentLabel}. ` : '';
        const notificationMessage = `${reservationContext}${stageContext}Nouvelle preuve de paiement (${methodLabel}) de ${amountToPay?.toLocaleString()} FCFA. Cliquez pour valider.`;

        await NotificationService.sendToAdmins({
          title: "💰 Nouvelle preuve de paiement",
          message: notificationMessage,
          type: "payment",
          link: booking ? "/AdminDashboard?tab=reservations" : "/AdminDashboard?tab=payment_proofs"
        });

        for (const admin of adminUsers) {
          await SendEmail({
            to: admin.email,
            subject: "💰 Nouvelle preuve de paiement à valider",
            body: `Bonjour ${admin.full_name},\n\nUne nouvelle preuve de paiement nécessite votre validation:\n\nMontant: ${amountToPay?.toLocaleString()} FCFA\nMéthode: ${methodLabel}\nType: ${booking ? 'Réservation' : 'Abonnement'}\nService: ${booking?.service_title || '—'}\nClient: ${booking?.client_name || currentUser.full_name || currentUser.email}\nÉchéance: ${installmentLabel || '—'}\nDate: ${booking?.event_date || '—'} à ${booking?.event_time || '—'}\nCode: ${proofCode}\n\nAccéder au back office: ${window.location.origin}/AdminDashboard?tab=reservations\n\nCordialement,\nL'équipe EventCrafter`
          });
        }

        setSuccessMessage({
          title: "Preuve de Paiement Envoyée!",
          description: "Votre preuve a été transmise à notre équipe. Nous validerons votre paiement dans les 24 heures."
        });
        setSuccess(true);
        setLoading(false);
        setTimeout(() => {
          setIsOpen(false);
          if (onPaymentComplete) onPaymentComplete();
          setSuccess(false);
          setProofImage(null);
          setProofMimeType("");
          setProofFileName("");
        }, 3500);
        return;
      } catch (proofError) {
        console.error("Error creating payment proof:", proofError);
        setLoading(false);
        const errorMessage = proofError?.message || proofError?.error || "Erreur inconnue lors de la soumission";
        toast({
          title: "Erreur de soumission",
          description: errorMessage,
          variant: "destructive"
        });
        return;
      }
    } catch (error) {
      console.error("Payment failed", error);
      const errorMessage = error?.message || "Erreur inconnue. Veuillez réessayer.";
      toast({
        title: "Échec du Paiement",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {!onOpenChange && (
        <DialogTrigger asChild>
          <Button className="bg-[#2C2C2C] hover:bg-black text-white">
            <CreditCard className="w-4 h-4 mr-2" />
            Pay {amountToPay?.toLocaleString()} FCFA
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Paiement sécurisé (séquestre)</DialogTitle>
        </DialogHeader>

        {success ? (
          <div className="py-10 text-center animate-in fade-in zoom-in">
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">{successMessage.title}</h3>
            <p className="text-stone-500 mt-2">{successMessage.description}</p>
          </div>
        ) : (
          <div className="py-2">
            <div className="bg-stone-50 p-4 rounded-lg mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-stone-500">Service</span>
                <span className="font-medium text-stone-900">{booking?.service_title || (invoice?.type === 'subscription' ? 'Subscription Payment' : 'Event Service')}</span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>{invoice ? `Invoice ${invoice.invoice_number}` : 'Total'}</span>
                <span>{amountToPay?.toLocaleString()} FCFA</span>
              </div>
              {!fixedInstallment && plan && plan.steps.length > 0 && (
                <div className="mt-3 text-xs space-y-1 border-t pt-2">
                  <p className="font-semibold text-stone-700">Échéancier de paiement</p>
                  {plan.steps.map((st) => {
                    const done = plan.paid >= st.target - 1;
                    const current = plan.next && plan.next.target === st.target;
                    return (
                      <div key={st.label} className={`flex justify-between ${done ? 'text-green-700' : current ? 'font-bold text-stone-900' : 'text-stone-400'}`}>
                        <span>{done ? '✓ ' : current ? '→ ' : ''}{st.label} ({Math.round(st.share * 100)} %)</span>
                        <span>{Math.round(st.share * plan.total).toLocaleString()} FCFA</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {fixedInstallment && (
                <div className="mt-3 text-xs space-y-1 border-t pt-2">
                  <p className="font-semibold text-stone-700">Échéancier de paiement 10 / 50 / 40</p>
                  <p>1. Réservation — 10 % : {Math.round(fixedTotal * 0.10).toLocaleString()} FCFA</p>
                  <p>2. Après signature du contrat — 50 % : {Math.round(fixedTotal * 0.50).toLocaleString()} FCFA</p>
                  <p>3. Au plus tard à J-5 — 40 % : {(fixedTotal - Math.round(fixedTotal * 0.60)).toLocaleString()} FCFA</p>
                  <p className="text-stone-600 pt-2">Après la signature, avance au prestataire : 30 % pour un prestataire vérifié ayant au moins 3 prestations réussies, sinon 20 %. Le reste demeure en séquestre. La commission est prélevée une seule fois au versement final.</p>
                  {!fixedNext && fixedCandidate === 2 && !contractSigned && <p className="font-medium text-amber-700">La deuxième échéance sera disponible après signature du contrat par les deux parties.</p>}
                </div>
              )}
              {booking && (
                <div className="mt-2 text-xs text-stone-500 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-green-600" /> Funds held in escrow until event completion
                </div>
              )}
            </div>

            <Tabs value={activeMethod} onValueChange={setActiveMethod} className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="orange">Orange Money</TabsTrigger>
                <TabsTrigger value="mtn">MTN Mobile Money</TabsTrigger>
                <TabsTrigger value="bank">Virement bancaire</TabsTrigger>
              </TabsList>

              <form onSubmit={handlePayment}>
                <TabsContent value="orange" className="space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-orange-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center gap-2 text-orange-700 font-semibold">
                        <Smartphone className="w-4 h-4" />
                        Code de paiement USSD Orange Money
                      </div>

                      <div className="bg-white rounded-lg p-4 border-2 border-orange-300">
                        <p className="text-xs text-stone-600 mb-2">Composez ce code sur votre téléphone:</p>
                        <code className="text-2xl font-bold text-orange-600 block select-all">
                          #150*47*974936*{amountToPay}#
                        </code>
                      </div>

                      <p className="text-xs text-stone-600">
                        Après avoir composé ce code, suivez les instructions sur votre téléphone pour confirmer le paiement.
                      </p>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => copyToClipboard(`#150*47*974936*${amountToPay}#`, "Code USSD")}
                      >
                        Copier le code
                      </Button>

                      <div className="pt-2 border-t border-orange-200">
                        <p className="text-xs text-stone-700">
                          <strong>Montant à envoyer :</strong> {amountToPay?.toLocaleString()} FCFA
                        </p>
                        <p className="text-xs text-stone-600 mt-1">
                          Après le transfert, téléchargez votre preuve ci-dessous. Notre équipe validera votre paiement sous 24 heures.
                        </p>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="mtn" className="space-y-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 space-y-3">
                    <div className="font-semibold text-yellow-800 flex items-center gap-2"><Smartphone className="w-4 h-4" /> Paiement MTN Mobile Money</div>
                    <p className="text-sm text-stone-700">Composez ce code USSD sur votre téléphone, puis confirmez le transfert :</p>
                    <div className="bg-white rounded-lg border-2 border-yellow-300 p-4">
                      <code className="text-xl sm:text-2xl font-bold text-yellow-800 block break-all select-all">*126*3**1*670934378*{amountToPay}#</code>
                      <p className="text-xs text-stone-500 mt-2">Numéro bénéficiaire : {MTN_MOMO_NUMBER}</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => copyToClipboard(`*126*3**1*670934378*${amountToPay}#`, "Code USSD MTN")}>Copier le code USSD</Button>
                    <p className="text-sm text-stone-700"><strong>Montant :</strong> {amountToPay?.toLocaleString()} FCFA</p>
                    <p className="text-xs text-stone-600">Après confirmation du transfert, joignez votre reçu ou la capture du SMS de confirmation ci-dessous.</p>
                  </div>
                </TabsContent>

                <TabsContent value="bank" className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
                    <div className="font-semibold text-blue-800 flex items-center gap-2"><Landmark className="w-4 h-4" /> Virement bancaire</div>
                    <p className="text-sm text-stone-700">Effectuez un virement du montant exact sur le compte bancaire EventCrafter ci-dessous.</p>
                    <div className="bg-white rounded-lg border-2 border-blue-200 p-4">
                      <p className="text-xs text-stone-500 mb-1">Numéro de compte</p>
                      <code className="text-2xl font-bold text-blue-800 block select-all">{BANK_ACCOUNT_NUMBER}</code>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => copyToClipboard(BANK_ACCOUNT_NUMBER, "Numéro de compte")}>Copier le numéro de compte</Button>
                    <p className="text-sm text-stone-700"><strong>Montant à virer :</strong> {amountToPay?.toLocaleString()} FCFA</p>
                    <p className="text-xs text-stone-600">Une fois le virement effectué, téléchargez le reçu bancaire (image ou PDF) ci-dessous. Le paiement restera en attente jusqu'à vérification par notre équipe.</p>
                  </div>
                </TabsContent>

                <div className="space-y-3 bg-gradient-to-br from-rose-50 to-orange-50 border-2 border-rose-200 rounded-lg p-4 mt-4">
                  <div className="flex items-center gap-2 text-rose-700 font-semibold">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Étape Finale : Preuve de Paiement</span>
                  </div>

                  <div className="bg-white rounded-lg p-3 border border-rose-100">
                    <p className="text-xs text-stone-700 mb-2">
                      <strong>Instructions :</strong>
                    </p>
                    <ol className="text-xs text-stone-600 space-y-1 list-decimal ml-4">
                      <li>Effectuez le transfert avec les informations ci-dessus</li>
                      <li>Prenez une capture d'écran du message de confirmation</li>
                      <li>Téléchargez la preuve ci-dessous</li>
                      <li>Validez pour soumettre à l'équipe</li>
                    </ol>
                  </div>

                  <div className="border-2 border-dashed border-rose-300 bg-white rounded-lg p-4 text-center hover:border-rose-400 transition-colors">
                    {proofImage ? (
                      <div className="space-y-3">
                        <div className="relative inline-block">
                          {proofMimeType === "application/pdf" ? (
                            <a href={proofImage} target="_blank" rel="noreferrer" className="text-blue-700 underline break-all">{proofFileName || "Ouvrir le reçu PDF"}</a>
                          ) : (
                            <img src={proofImage} alt="Preuve de paiement" className="max-h-64 mx-auto rounded-lg border-2 border-green-200 shadow-md" />
                          )}
                          <div className="absolute -top-2 -right-2 bg-green-500 text-white rounded-full p-1"><CheckCircle2 className="w-4 h-4" /></div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-sm text-green-700 font-semibold">Preuve téléchargée avec succès</p>
                          <p className="text-xs text-stone-500">{proofFileName || "Votre justificatif sera transmis à l'équipe de validation."}</p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-rose-300 text-rose-600 hover:bg-rose-50"
                            onClick={() => { setProofImage(null); setProofMimeType(""); setProofFileName(""); }}
                          >
                            Changer l'image
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer block">
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={handleProofUpload}
                          disabled={uploadingProof}
                        />
                        <div className="space-y-3 py-4">
                          <div className="text-5xl">
                            {uploadingProof ? (
                              <Loader2 className="w-12 h-12 mx-auto animate-spin text-rose-400" />
                            ) : (
                              <div className="w-16 h-16 mx-auto bg-rose-100 rounded-full flex items-center justify-center">
                                <span className="text-3xl">📤</span>
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="text-base text-stone-800 font-semibold mb-1">
                              {uploadingProof ? "Téléchargement en cours..." : "Télécharger la preuve de paiement"}
                            </p>
                            <p className="text-sm text-stone-600">
                              Cliquez pour sélectionner votre capture d'écran
                            </p>
                          </div>
                          <div className="flex items-center justify-center gap-2 text-xs text-stone-500">
                            <span>JPG</span>
                            <span>•</span>
                            <span>PNG</span>
                            <span>•</span>
                            <span>HEIC / PDF</span>
                          </div>
                        </div>
                      </label>
                    )}
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs text-blue-800">
                      <strong>Notification automatique :</strong> Notre équipe recevra une alerte immédiate et validera votre paiement sous 24 heures.
                    </p>
                  </div>
                </div>

                <Button type="submit" className="w-full bg-rose-600 hover:bg-rose-700 h-11 mt-6" disabled={loading || (fixedInstallment && amountToPay <= 0)}
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...
                    </>
                  ) : (
                    `Confirm Payment of ${amountToPay?.toLocaleString()} FCFA`
                  )}
                </Button>
              </form>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}