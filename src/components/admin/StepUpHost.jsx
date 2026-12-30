import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { sendAdminOtp, verifyAdminOtp } from '@/lib/adminMfa';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Fenetre de re-confirmation par code recu par e-mail, ouverte par requireStepUp() (src/lib/stepUp.js).
// A monter une fois par page admin.
export default function StepUpHost() {
  const [req, setReq] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const open = (e) => {
      setCode(''); setMessage(''); setReq(e.detail);
      sendAdminOtp().then((r) => setMessage(`Code envoye a ${r.to}.`), (err) => setMessage(err.message));
    };
    window.addEventListener('admin-step-up', open);
    return () => window.removeEventListener('admin-step-up', open);
  }, []);

  const close = (ok) => { req?.resolve(ok); setReq(null); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await verifyAdminOtp(code);
    } catch (err) {
      setBusy(false); setMessage(err.message || 'Code incorrect ou expire.'); setCode(''); return;
    }
    setBusy(false);
    supabase.rpc('log_admin_event', { p_action: 'step_up' }).then(() => {}, () => {});
    close(true);
  };

  return (
    <Dialog open={!!req} onOpenChange={(o) => { if (!o) close(false); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Confirmer avec le code recu par e-mail</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-stone-600">Cette action est sensible : saisissez le code a 6 chiffres que nous venons d'envoyer a l'e-mail de votre compte.</p>
          <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" autoFocus
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="text-center text-xl tracking-widest" />
          {message && <p className="text-sm text-red-600">{message}</p>}
          <Button type="submit" disabled={busy || code.length !== 6} className="w-full">{busy ? 'Verification...' : 'Confirmer'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
