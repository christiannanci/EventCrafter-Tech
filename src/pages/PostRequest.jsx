import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Plus, Trash2 } from 'lucide-react';
import { Lead, ServiceRequest } from '@/api/entities';
import { base44 } from '@/api/apiClient';
import { useLanguage } from '@/components/LanguageContext';
import { usePlanningCatalog } from '@/components/planning/usePlanner';
import { todayLocal } from '@/components/planning/planningCore';
import { buildRequest, emptyDraft, isDuplicate, validateStep } from '@/components/requests/requestCore';
import { notifyVendors } from '@/components/requests/notifyVendors';
import { createPageUrl } from '@/utils';

const KEY = 'ec_request_draft_v1';
const input = 'w-full min-h-[44px] rounded-lg border border-[#14263C]/25 bg-white px-3 text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#A96B26]';
const btn = 'inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#A96B26]';
const primary = `${btn} bg-[#14263C] text-white hover:bg-[#14263C]/90 disabled:opacity-50`;
const secondary = `${btn} border border-[#14263C]/30 bg-white text-[#14263C] hover:bg-[#F8F4EB]`;

function loadDraft() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.d) return v; } catch { /* brouillon illisible : on repart de zéro */ }
  return null;
}

export default function PostRequest() {
  const { language } = useLanguage();
  const fr = language !== 'en';
  const tr = (a, b) => (fr ? a : b);
  const navigate = useNavigate();
  const { view, error, geo } = usePlanningCatalog();
  const saved = useMemo(loadDraft, []);
  const [step, setStep] = useState(saved?.step || 1);
  const [d, setD] = useState(saved?.d || emptyDraft());
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [done, setDone] = useState(null);
  const today = todayLocal();

  // Préremplissage depuis Outils / Marché : uniquement des paramètres non sensibles, jamais d'envoi automatique.
  useEffect(() => {
    if (!view || saved) return;
    const q = new URLSearchParams(window.location.search);
    const fam = q.get('planner_family'), spec = q.get('planner_specialty');
    setD((p) => ({
      ...p,
      type: view.templates.some((t) => t.id === q.get('event_type')) ? q.get('event_type') : p.type,
      date: /^\d{4}-\d{2}-\d{2}$/.test(q.get('event_date') || '') ? q.get('event_date') : p.date,
      city: q.get('city') || p.city,
      guests: /^\d+$/.test(q.get('guests') || '') ? q.get('guests') : p.guests,
      lines: fam && view.families.some((f) => f.id === fam) && !p.lines.length ? [{ id: 'l0', family: fam, specialty: view.specialties.some((s) => s.id === spec) ? spec : '', min: '', max: '' }] : p.lines,
    }));
  }, [view, saved]);

  useEffect(() => { // brouillon gardé sur l'appareil (conservé pendant la connexion)
    if (!done) try { localStorage.setItem(KEY, JSON.stringify({ step, d })); } catch { /* stockage indisponible */ }
  }, [step, d, done]);

  if (error) return <div className="p-8 text-center">{tr('Le formulaire est momentanément indisponible. Réessayez plus tard.', 'The form is temporarily unavailable. Please try again later.')}</div>;
  if (!view) return <div className="p-8 text-center" role="status">{tr('Chargement…', 'Loading…')}</div>;

  const set = (patch) => setD((p) => ({ ...p, ...patch }));
  const fam = (id) => view.families.find((f) => f.id === id);
  const spec = (id) => view.specialties.find((s) => s.id === id);
  const nm = (o) => (o ? (fr ? o.fr : o.en) : '');
  const errs = validateStep(step, d, today);
  const msg = { type: tr('Choisissez le type d’événement.', 'Choose the event type.'), date: tr('Indiquez une date valide.', 'Enter a valid date.'), past: tr('La date est passée.', 'The date has passed.'), city: tr('Indiquez la ville.', 'Enter the city.'), guests: tr('Nombre d’invités invalide.', 'Invalid guest count.'), lines: tr('Sélectionnez au moins un service.', 'Select at least one service.'), tooMany: tr('12 services au maximum par demande.', 'Up to 12 services per request.'), budget: tr('Vérifiez les fourchettes de budget (montants entiers, maximum ≥ minimum).', 'Check the budget ranges (whole amounts, maximum ≥ minimum).'), description: tr('Décrivez votre besoin.', 'Describe what you need.'), consent: tr('Confirmez le récapitulatif.', 'Please confirm the summary.') };
  const next = () => { if (errs.length) { setShowErrors(true); return; } setShowErrors(false); setStep(step + 1); };
  const addLine = (id) => id && set({ lines: [...d.lines, { id: `l${Date.now()}`, family: spec(id) ? spec(id).family : id, specialty: spec(id) ? id : '', min: '', max: '' }] });
  const setLine = (id, patch) => set({ lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const goLogin = () => navigate(`/Login?next=${encodeURIComponent(createPageUrl('PostRequest'))}`);

  const publish = async () => {
    if (errs.length) { setShowErrors(true); return; }
    let user;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) { goLogin(); return; } // le brouillon reste sur l'appareil
    setBusy(true); setFailed('');
    try {
      const { parent, children } = buildRequest(d);
      const existing = await Lead.filter({ created_by_id: user.id, status: 'open' }).catch(() => []);
      const fresh = children.filter((c) => !isDuplicate(existing, parent, c, user.id));
      if (!fresh.length) { setFailed(tr('Une demande identique est déjà ouverte pour ces services.', 'An identical request is already open for these services.')); return; }
      const request = await ServiceRequest.create({ ...parent, client_name: user.first_name || user.email, status: 'published' });
      const lines = [];
      for (const c of fresh) {
        const lead = await Lead.create({
          request_id: request.id, client_id: user.id, client_name: user.first_name || user.email,
          event_type: parent.event_type, service_category: fam(c.family_code).fr, family_code: c.family_code, specialty_code: c.specialty_code,
          event_date: parent.event_date, location: parent.city, guest_count: parent.guest_count, budget: c.budget,
          budget_min: c.budget_min, budget_max: c.budget_max, urgent: parent.urgent, description: parent.description, status: 'open',
        });
        lines.push({ lead, familyName: fam(c.family_code).fr, familyCode: c.family_code });
      }
      try { await notifyVendors({ user, parent, lines }); } catch (e) { console.error('Notification prestataires:', e); }
      try { localStorage.removeItem(KEY); } catch { /* sans effet */ }
      setDone(lines.length);
    } catch (e) {
      console.error(e);
      setFailed(tr('La publication a échoué. Votre brouillon est conservé, réessayez.', 'Publishing failed. Your draft is kept, please try again.'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="min-h-screen bg-[#F8F4EB] flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-sm">
          <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-[#2ECC71]" aria-hidden />
          <h1 className="font-editorial text-2xl text-[#14263C]">{tr('Demande publiée', 'Request published')}</h1>
          <p className="my-3">{tr(`${done} service(s) transmis aux prestataires concernés. Vous serez notifié des réponses.`, `${done} service(s) sent to the relevant providers. You will be notified of replies.`)}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link className={secondary} to="/">{tr('Accueil', 'Home')}</Link>
            <Link className={primary} to="/ClientDashboard?tab=my_requests">{tr('Voir mes demandes', 'View my requests')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const steps = [tr('Votre événement', 'Your event'), tr('Vos besoins', 'Your needs'), tr('Vérification', 'Review')];
  const available = view.families.map((f) => ({ f, items: [f, ...view.specialties.filter((s) => s.family === f.id)] }));
  const label = (l) => (l.specialty ? `${nm(fam(l.family))} › ${nm(spec(l.specialty))}` : nm(fam(l.family)));
  const modeText = { global: tr('Budget global', 'Overall budget'), per_service: tr('Budget par service', 'Budget per service'), discuss: tr('À discuter', 'To be discussed') }[d.budgetMode];
  const cityList = [...geo.cities].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="min-h-screen bg-[#F8F4EB] px-4 py-8 text-[#1F2937]">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-editorial text-3xl text-[#14263C]">{tr('Publier une demande', 'Post a request')}</h1>
        <p className="mt-1 text-sm">{tr('Aucun compte n’est nécessaire pour préparer votre demande : la connexion est demandée uniquement pour la publier. Votre brouillon reste sur cet appareil.', 'No account is needed to prepare your request: sign-in is only asked when you publish. Your draft stays on this device.')}</p>
        <ol className="my-4 grid grid-cols-3 gap-2 text-center text-sm" aria-label={tr('Étapes', 'Steps')}>
          {steps.map((s, i) => <li key={s} aria-current={step === i + 1 ? 'step' : undefined} className={`rounded-lg p-2 ${step === i + 1 ? 'bg-[#14263C] text-white' : 'bg-white'}`}>{i + 1}. {s}</li>)}
        </ol>

        <div className="space-y-4 rounded-xl bg-white p-4 shadow-sm">
          {step === 1 && (<>
            <label className="block text-sm">{tr('Type d’événement', 'Event type')}
              <select className={input} value={d.type} onChange={(e) => set({ type: e.target.value })}>
                <option value="">{tr('Choisir', 'Choose')}</option>
                {[...new Set(view.templates.map((t) => (fr ? t.groupFR : t.groupEN)))].map((g) => <optgroup key={g} label={g}>{view.templates.filter((t) => (fr ? t.groupFR : t.groupEN) === g).map((t) => <option key={t.id} value={t.id}>{nm(t)}</option>)}</optgroup>)}
              </select>
            </label>
            <label className="block text-sm">{tr('Date de l’événement', 'Event date')}
              <input className={input} type="date" min={today} value={d.date} onChange={(e) => set({ date: e.target.value })} />
            </label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={d.urgent} onChange={(e) => set({ urgent: e.target.checked })} />{tr('Demande urgente (événement proche, même jour possible)', 'Urgent request (close date, same day allowed)')}</label>
            <label className="block text-sm">{tr('Ville', 'City')}
              <input className={input} list="ec-cities" value={d.city} onChange={(e) => set({ city: e.target.value })} />
              <datalist id="ec-cities">{cityList.map((c) => <option key={c.code || c.id} value={c.name} />)}</datalist>
            </label>
            <label className="block text-sm">{tr('Nombre d’invités (facultatif)', 'Guests (optional)')}
              <input className={input} type="number" min="0" step="1" inputMode="numeric" value={d.guests} onChange={(e) => set({ guests: e.target.value })} />
            </label>
          </>)}

          {step === 2 && (<>
            <fieldset>
              <legend className="text-sm font-medium">{tr('Services recherchés', 'Services needed')}</legend>
              <ul className="my-2 space-y-2">
                {d.lines.map((l) => (
                  <li key={l.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{label(l)}</span>
                      <button type="button" className={secondary} aria-label={`${tr('Retirer', 'Remove')} ${label(l)}`} onClick={() => set({ lines: d.lines.filter((x) => x.id !== l.id) })}><Trash2 className="h-4 w-4" aria-hidden /></button></div>
                    {d.budgetMode === 'per_service' && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <label className="text-sm">{tr('Minimum (FCFA)', 'Minimum (FCFA)')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={l.min} onChange={(e) => setLine(l.id, { min: e.target.value })} /></label>
                        <label className="text-sm">{tr('Maximum (FCFA)', 'Maximum (FCFA)')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={l.max} onChange={(e) => setLine(l.id, { max: e.target.value })} /></label>
                      </div>)}
                  </li>))}
              </ul>
              <label className="block text-sm">{tr('Ajouter un service', 'Add a service')}
                <select className={input} value="" onChange={(e) => addLine(e.target.value)}>
                  <option value="">{tr('Choisir…', 'Choose…')}</option>
                  {available.map(({ f, items }) => <optgroup key={f.id} label={nm(f)}>{items.map((x) => <option key={x.id} value={x.id}>{nm(x)}</option>)}</optgroup>)}
                </select>
              </label>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-medium">{tr('Budget', 'Budget')}</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {[['discuss', tr('À discuter', 'To be discussed')], ['global', tr('Budget global', 'Overall budget')], ['per_service', tr('Par service', 'Per service')]].map(([v, t]) => (
                  <label key={v} className={`${btn} cursor-pointer border ${d.budgetMode === v ? 'bg-[#14263C] text-white' : 'bg-white'}`}><input type="radio" className="sr-only" name="bm" checked={d.budgetMode === v} onChange={() => set({ budgetMode: v })} />{t}</label>))}
              </div>
              {d.budgetMode === 'global' && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-sm">{tr('Minimum (FCFA)', 'Minimum (FCFA)')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={d.globalMin} onChange={(e) => set({ globalMin: e.target.value })} /></label>
                  <label className="text-sm">{tr('Maximum (FCFA)', 'Maximum (FCFA)')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={d.globalMax} onChange={(e) => set({ globalMax: e.target.value })} /></label>
                </div>)}
            </fieldset>
            <label className="block text-sm">{tr('Décrivez votre besoin', 'Describe your need')}
              <textarea className={`${input} h-28 py-2`} value={d.description} onChange={(e) => set({ description: e.target.value })} />
            </label>
          </>)}

          {step === 3 && (<>
            <h2 className="font-editorial text-xl text-[#14263C]">{tr('Vérifiez votre demande', 'Review your request')}</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt>{tr('Événement', 'Event')}</dt><dd>{nm(view.templates.find((t) => t.id === d.type))}</dd>
              <dt>{tr('Date', 'Date')}</dt><dd>{d.date}{d.urgent ? ` (${tr('urgent', 'urgent')})` : ''}</dd>
              <dt>{tr('Ville', 'City')}</dt><dd>{d.city}</dd>
              {d.guests !== '' && (<><dt>{tr('Invités', 'Guests')}</dt><dd>{d.guests}</dd></>)}
              <dt>{tr('Budget', 'Budget')}</dt><dd>{modeText}{d.budgetMode === 'global' ? ` : ${buildRequest(d).children[0]?.budget || ''}` : ''}</dd>
              <dt>{tr('Services', 'Services')}</dt>
              <dd><ul>{buildRequest(d).children.map((c, i) => <li key={d.lines[i].id}>{label(d.lines[i])}{d.budgetMode === 'per_service' && c.budget ? ` — ${c.budget}` : ''}</li>)}</ul></dd>
            </dl>
            <p className="whitespace-pre-wrap rounded-lg bg-[#F8F4EB] p-3 text-sm">{d.description}</p>
            <p className="text-xs">{tr('Votre demande est transmise aux prestataires actifs de ces services. Vos coordonnées ne leur sont pas communiquées automatiquement.', 'Your request is sent to active providers of these services. Your contact details are not shared automatically.')}</p>
            <label className="flex min-h-[44px] items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5" checked={d.consent} onChange={(e) => set({ consent: e.target.checked })} />{tr('Je confirme ce récapitulatif et j’accepte qu’il soit transmis aux prestataires concernés.', 'I confirm this summary and agree it is sent to the relevant providers.')}</label>
          </>)}

          {showErrors && errs.length > 0 && <ul role="alert" className="text-sm text-red-700">{errs.map((e) => <li key={e}>{msg[e]}</li>)}</ul>}
          {failed && <p role="alert" className="text-sm text-red-700">{failed}</p>}
          <div className="flex justify-between gap-2">
            {step > 1 ? <button type="button" className={secondary} onClick={() => { setShowErrors(false); setStep(step - 1); }}>{tr('Retour', 'Back')}</button> : <span />}
            {step < 3 ? <button type="button" className={primary} onClick={next}>{tr('Continuer', 'Continue')}</button>
              : <button type="button" className={primary} disabled={busy} onClick={publish}>{busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}{tr('Publier la demande', 'Publish request')}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
