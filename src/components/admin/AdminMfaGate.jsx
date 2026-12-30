import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { sendAdminOtp, verifyAdminOtp, isOtpVerified } from '@/lib/adminMfa';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, Loader2 } from 'lucide-react';
import StepUpHost from '@/components/admin/StepUpHost';

const IDLE_MS = 30 * 60 * 1000; // deconnexion de l'admin apres 30 min d'inactivite

// Double authentification obligatoire pour les administrateurs : code a 6 chiffres envoye par e-mail au compte.
// - Session deja verifiee : affiche le contenu.
// - Sinon : envoie un code (valable 10 min) et demande de le saisir.
// La base applique aussi la regle (public.is_admin() exige la session verifiee une fois admin_otp_config.enforce = true).
export default function AdminMfaGate({ required = true, children }) {
  const [state, setState] = useState('loading'); // loading | ok | challenge | error
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const send = async () => {
    setMessage('');
    try {
      const r = await sendAdminOtp();
      setSentTo(r.to);
      setState('challenge');
    } catch (e) {
      setMessage(e?.message || "Impossible d'envoyer le code.");
      setState('error');
    }
  };

  const init = async () => {
    setState('loading');
    try {
      if (await isOtpVerified()) return setState('ok');
    } catch { /* on tente l'envoi d'un code */ }
    await send();
  };

  useEffect(() => {
    if (!required) return setState('ok');
    init();
  }, [required]);

  const verify = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setMessage('Saisissez les 6 chiffres recus par e-mail.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await verifyAdminOtp(code);
      setState('ok');
    } catch (err) {
      setMessage(err?.message || 'Code incorrect ou expire.');
      setCode('');
    }
    setBusy(false);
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
            Verification en deux etapes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === 'error' && (
            <>
              <p className="text-sm text-red-600">{message}</p>
              <Button onClick={init} className="w-full">Reessayer</Button>
            </>
          )}

          {state === 'challenge' && (
            <form onSubmit={verify} className="space-y-3">
              <p className="text-sm text-stone-600">
                Un code a 6 chiffres vient d'etre envoye a <span className="font-medium">{sentTo}</span>. Il est valable 10 minutes.
              </p>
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
                {busy ? 'Verification...' : 'Valider'}
              </Button>
              <Button type="button" variant="ghost" onClick={send} className="w-full text-xs">Renvoyer le code</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
