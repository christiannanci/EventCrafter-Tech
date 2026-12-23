import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, Loader2 } from 'lucide-react';
import StepUpHost from '@/components/admin/StepUpHost';

const IDLE_MS = 30 * 60 * 1000; // deconnexion de l'admin apres 30 min d'inactivite

// Double authentification (TOTP) obligatoire pour les administrateurs.
// - Aucun facteur enregistre : affiche le QR code d'enrolement (Google Authenticator, Authy, 2FAS...).
// - Facteur enregistre mais session non verifiee : demande le code a 6 chiffres.
// - Session verifiee (aal2) : affiche le contenu.
// La base applique aussi la regle (public.is_admin() exige aal2 des qu'un facteur est verifie).
export default function AdminMfaGate({ required = true, children }) {
  const [state, setState] = useState('loading'); // loading | ok | challenge | enroll | error
  const [factor, setFactor] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const init = async () => {
    setState('loading');
    setMessage('');
    try {
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === 'aal2') return setState('ok');

      const { data: list, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const verified = list?.totp || []; // "totp" ne contient que les facteurs verifies
      if (verified.length > 0) {
        setFactor({ id: verified[0].id });
        return setState('challenge');
      }
      // Facteurs commences mais jamais valides : on les retire pour repartir proprement.
      for (const f of (list?.all || []).filter((x) => x.factor_type === 'totp' && x.status === 'unverified')) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `EventCrafter Admin ${new Date().toISOString().slice(0, 10)}` });
      if (error) throw error;
      setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
      setState('enroll');
    } catch (e) {
      setMessage(e?.message || 'Impossible de preparer la double authentification.');
      setState('error');
    }
  };

  useEffect(() => {
    if (!required) return setState('ok');
    init();
  }, [required]);

  const verify = async (e) => {
    e.preventDefault();
    if (!factor || !/^\d{6}$/.test(code)) {
      setMessage('Saisissez les 6 chiffres affiches par votre application.');
      return;
    }
    setBusy(true);
    setMessage('');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    setBusy(false);
    if (error) {
      setMessage('Code incorrect ou expire. Verifiez l\'heure de votre telephone et reessayez.');
      setCode('');
      return;
    }
    setState('ok');
  };

  // Session admin courte : deconnexion apres inactivite. Une connexion est journalisee et notifiee (une fois par session).
  useEffect(() => {
    if (state !== 'ok' || !required) return;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => { await supabase.auth.signOut(); window.location.href = '/'; }, IDLE_MS);
    };
    const events = ['click', 'keydown', 'mousemove', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    try {
      if (!sessionStorage.getItem('admin_login_logged')) {
        sessionStorage.setItem('admin_login_logged', '1');
        supabase.rpc('log_admin_event', { p_action: 'connexion_admin' }).then(async () => {
          const { data } = await supabase.auth.getSession();
          fetch('/api/admin-alert', { method: 'POST', headers: { Authorization: `Bearer ${data?.session?.access_token}` } }).catch(() => {});
        }, () => {});
      }
    } catch { /* stockage indisponible : on ne journalise pas deux fois, pas de blocage */ }
    return () => { clearTimeout(timer); events.forEach((ev) => window.removeEventListener(ev, reset)); };
  }, [state, required]);

  if (state === 'ok') return <><StepUpHost />{children}</>;

  if (state === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="w-5 h-5 text-orange-600" />
            {state === 'enroll' ? 'Activer la double authentification' : 'Verification en deux etapes'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === 'error' && (
            <>
              <p className="text-sm text-red-600">{message}</p>
              <Button onClick={init} className="w-full">Reessayer</Button>
            </>
          )}

          {state === 'enroll' && factor && (
            <>
              <p className="text-sm text-stone-600">
                Le compte administrateur exige une double authentification. 1) Installez une application d'authentification
                (Google Authenticator, Authy, 2FAS). 2) Scannez ce QR code. 3) Saisissez le code a 6 chiffres affiche.
              </p>
              <div className="flex justify-center">
                <img src={factor.qr} alt="QR code de double authentification" className="w-44 h-44" />
              </div>
              <p className="text-xs text-stone-500 break-all">
                Impossible de scanner ? Saisissez cette cle dans l'application : <span className="font-mono">{factor.secret}</span>
              </p>
              <p className="text-xs text-stone-500">Conservez cette cle dans un endroit sur : elle permet de restaurer l'acces si vous perdez votre telephone.</p>
            </>
          )}

          {(state === 'enroll' || state === 'challenge') && (
            <form onSubmit={verify} className="space-y-3">
              {state === 'challenge' && (
                <p className="text-sm text-stone-600">Saisissez le code a 6 chiffres de votre application d'authentification.</p>
              )}
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="text-center text-xl tracking-widest"
                autoFocus
              />
              {message && <p className="text-sm text-red-600">{message}</p>}
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
                {busy ? 'Verification...' : state === 'enroll' ? 'Activer et continuer' : 'Valider'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
