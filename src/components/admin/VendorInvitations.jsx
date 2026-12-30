import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Link2, Ban } from 'lucide-react';

// Recrutement assisté (guide, section 18) : invitation limitée (30 jours), révocable, sans accès aux fiches des autres.
const linkFor = (token) => `${window.location.origin}/devenir-prestataire?invite=${token}`;
const state = (i) => (i.revoked_at ? 'Révoquée' : i.accepted_at ? 'Acceptée' : new Date(i.expires_at) < new Date() ? 'Expirée' : 'Active');

export default function VendorInvitations() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ business_name: '', city: '', private_note: '' });

  const load = async () => {
    const { data, error } = await supabase.from('vendor_invitation').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) toast.error('Invitations indisponibles (migration non appliquée ?)'); else setRows(data || []);
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    if (form.business_name.trim().length < 2) return toast.error('Indiquez le nom de l’entreprise.');
    setBusy(true);
    const { error } = await supabase.from('vendor_invitation').insert({
      business_name: form.business_name.trim(), city: form.city.trim() || null, private_note: form.private_note.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error('Création impossible.');
    setForm({ business_name: '', city: '', private_note: '' });
    toast.success('Invitation créée : copiez le lien pour l’envoyer.');
    load();
  };

  const revoke = async (i) => {
    const { error } = await supabase.from('vendor_invitation').update({ revoked_at: new Date().toISOString() }).eq('id', i.id);
    if (error) toast.error('Révocation impossible.'); else { toast.success('Invitation révoquée.'); load(); }
  };

  const copy = async (i) => {
    try { await navigator.clipboard.writeText(linkFor(i.token)); toast.success('Lien copié.'); } catch { toast.error('Copie impossible : sélectionnez le lien manuellement.'); }
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Inviter un prestataire</CardTitle>
        <CardDescription>Le lien affiche seulement le nom et la ville de l’invitation, expire après 30 jours et peut être révoqué. Il ne crée ni compte, ni badge, ni avis.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={create} className="grid sm:grid-cols-3 gap-3">
          <Input aria-label="Nom de l’entreprise" placeholder="Nom de l’entreprise" value={form.business_name} maxLength={120} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
          <Input aria-label="Ville" placeholder="Ville (facultatif)" value={form.city} maxLength={100} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <Input aria-label="Note privée" placeholder="Note privée (non visible)" value={form.private_note} maxLength={500} onChange={(e) => setForm({ ...form, private_note: e.target.value })} />
          <Button type="submit" disabled={busy} className="sm:col-span-3 w-full sm:w-auto min-h-[44px]">{busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Créer l’invitation</Button>
        </form>
        <ul className="divide-y">
          {rows.map((i) => (
            <li key={i.id} className="py-3 flex flex-wrap items-center gap-3 justify-between">
              <div>
                <p className="font-medium">{i.business_name}{i.city ? ` · ${i.city}` : ''}</p>
                <p className="text-xs text-stone-500">{state(i)} · expire le {new Date(i.expires_at).toLocaleDateString('fr-FR')}</p>
              </div>
              {state(i) === 'Active' && (
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => copy(i)}><Link2 className="w-4 h-4 mr-2" />Copier le lien</Button>
                  <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => revoke(i)}><Ban className="w-4 h-4 mr-2" />Révoquer</Button>
                </div>
              )}
            </li>
          ))}
          {rows.length === 0 && <li className="py-3 text-sm text-stone-500">Aucune invitation.</li>}
        </ul>
      </CardContent>
    </Card>
  );
}
