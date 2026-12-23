import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from "@/api/apiClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Crown } from "lucide-react";
import { createPageUrl } from '@/utils';

// Section abonnement du prestataire : formule en cours, date de fin, paiement en attente de validation (24 h).
export default function SubscriptionStatusCard({ vendorProfile, userId, onUpgrade }) {
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!userId) return;
    base44.entities.Membership.filter({ user_id: userId })
      .then((list) => setPending((list || []).filter((m) => ['pending_validation', 'pending_payment', 'pending_contract'].includes(m.status))
        .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0] || null))
      .catch(() => setPending(null));
  }, [userId]);

  const plan = vendorProfile?.plan || 'free';
  const end = vendorProfile?.subscription_end_date ? new Date(vendorProfile.subscription_end_date) : null;
  const active = plan !== 'free' && (!end || end > new Date());
  const label = !active ? 'Gratuit' : String(plan).includes('gold') ? 'Gold' : 'Premium';
  const daysLeft = active && end ? Math.ceil((end - new Date()) / 86400000) : null;

  return (
    <Card className={active ? 'border-blue-300 bg-blue-50/40' : ''}>
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-stone-500">Mon abonnement</p>
            <p className="flex items-center gap-2 text-2xl font-bold">{active && <Crown className="h-5 w-5 text-amber-500" />}{label}</p>
            {active && end && (
              <p className={`text-sm ${daysLeft <= 7 ? 'font-medium text-red-600' : 'text-stone-600'}`}>
                Valable jusqu'au {end.toLocaleDateString('fr-FR')} ({daysLeft} jour{daysLeft > 1 ? 's' : ''} restant{daysLeft > 1 ? 's' : ''}). Vous serez prévenu 7 jours avant et la veille.
              </p>
            )}
          </div>
          {!pending && <Button onClick={onUpgrade}>{active ? 'Prolonger ou changer de formule' : 'Passer à Premium ou Gold'}</Button>}
        </div>
        {pending?.status === 'pending_validation' && (
          <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>Paiement de votre abonnement ({pending.amount?.toLocaleString()} {pending.currency || 'FCFA'}) envoyé : EventCrafter le vérifie <strong>sous 24 heures</strong>. Vous serez prévenu dès l'activation.</p>
          </div>
        )}
        {pending && pending.status !== 'pending_validation' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
            <p>Votre demande d'abonnement n'est pas finalisée (contrat ou paiement).</p>
            <Button asChild size="sm" variant="outline"><Link to={`${createPageUrl('SubscriptionCheckout')}?membership_id=${pending.id}`}>Continuer</Link></Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
