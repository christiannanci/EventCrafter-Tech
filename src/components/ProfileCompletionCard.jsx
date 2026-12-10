import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle } from "lucide-react";

/**
 * Barre de progression du profil prestataire.
 * Calculee uniquement a partir de donnees existantes (aucune colonne a ajouter).
 * props: vendorProfile, services (liste des services du prestataire), onAction(tab, openNewService)
 */
export function computeProfileSteps(vendorProfile, services = []) {
  const visible = (services || []).filter(s => !s.is_hidden && !s.is_suspended);
  const v = vendorProfile || {};
  return [
    { key: 'account', label: "Compte créé (nom, téléphone, ville)", done: !!(v.business_name && v.phone && v.city) },
    { key: 'service', label: "Premier service publié", done: visible.length > 0, action: { tab: 'listings', openNew: true }, cta: 'Publier' },
    { key: 'photo', label: "Photo sur au moins un service", done: visible.some(s => !!s.image_url), action: { tab: 'listings' }, cta: 'Ajouter' },
    { key: 'desc', label: "Description détaillée (100 caractères ou plus)", done: visible.some(s => (s.description || '').trim().length >= 100), action: { tab: 'listings' }, cta: 'Compléter' },
    { key: 'price', label: "Prix de départ renseigné", done: visible.some(s => Number(s.price_min) > 0), action: { tab: 'listings' }, cta: 'Renseigner' },
    { key: 'verif', label: "Entreprise vérifiée (badge de confiance)", done: v.verification_status === 'verified', pending: v.verification_status === 'pending', action: { tab: 'settings' }, cta: 'Demander' },
  ];
}

export default function ProfileCompletionCard({ vendorProfile, services, onAction }) {
  const steps = computeProfileSteps(vendorProfile, services);
  const doneCount = steps.filter(s => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);
  if (pct === 100) return null;

  return (
    <Card className="mb-6 border-stone-200">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-2">
          <p className="font-semibold text-stone-900">Votre profil est complet à {pct} %</p>
          <span className="text-xs text-stone-500">{doneCount}/{steps.length} étapes</span>
        </div>
        <div className="h-2.5 bg-stone-200 rounded-full overflow-hidden mb-4">
          <div
            className={`h-full transition-all duration-500 ${pct >= 80 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <ul className="space-y-2">
          {steps.map(s => (
            <li key={s.key} className="flex items-center gap-2 text-sm">
              {s.done
                ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                : <Circle className="w-4 h-4 text-stone-300 shrink-0" />}
              <span className={s.done ? 'text-stone-400 line-through' : 'text-stone-700'}>{s.label}</span>
              {!s.done && s.pending && <span className="text-xs text-amber-600">en cours de traitement</span>}
              {!s.done && !s.pending && s.action && onAction && (
                <Button variant="link" size="sm" className="h-auto p-0 ml-auto text-rose-600"
                  onClick={() => onAction(s.action.tab, !!s.action.openNew)}>
                  {s.cta}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-stone-500 mt-3">Un profil complet apparaît plus haut dans les recherches et inspire davantage confiance aux clients.</p>
      </CardContent>
    </Card>
  );
}
