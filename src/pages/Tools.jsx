import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { Calendar, Wallet, Users, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import { usePlanner } from '@/components/planning/usePlanner';
import * as C from '@/components/planning/planningCore';

const STATUSES = [['find', 'À trouver', 'To find'], ['quote', 'Devis reçu', 'Quote received'], ['booked', 'Réservé', 'Booked'], ['paid', 'Payé', 'Paid']];
const input = 'w-full min-h-[44px] rounded-lg border border-[#14263C]/25 bg-white px-3 text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#A96B26]';
const btn = 'inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#A96B26]';
const primary = `${btn} bg-[#14263C] text-white hover:bg-[#14263C]/90`;
const secondary = `${btn} border border-[#14263C]/30 bg-white text-[#14263C] hover:bg-[#F8F4EB]`;

export default function Tools() {
  const { language } = useLanguage();
  const fr = language !== 'en';
  const tr = (a, b) => (fr ? a : b);
  const { view, error, geo, store, stored, plan, update, addPlan, removePlan, selectPlan, newId } = usePlanner();
  const [tab, setTab] = useState('vendors');
  const fmt = (n) => (n === null ? '—' : `${new Intl.NumberFormat(fr ? 'fr-CM' : 'en-CM').format(n)} FCFA`);

  const template = useMemo(() => view && plan && (view.templates.find((t) => t.id === plan.type) || view.templates[0]), [view, plan]);

  if (error) return <div className="p-8 text-center text-[#1F2937]">{tr('Les outils sont momentanément indisponibles. Réessayez plus tard.', 'The tools are temporarily unavailable. Please try again later.')}</div>;
  if (!view || !plan || !template) return <div className="p-8 text-center text-[#1F2937]" role="status">{tr('Chargement…', 'Loading…')}</div>;

  const label = (id) => { const s = view.specialties.find((x) => x.id === id) || view.families.find((x) => x.id === id); return s ? (fr ? s.fr : s.en) : id; };
  const familyOf = (id) => view.specialties.find((s) => s.id === id)?.family || id;
  const leadDays = (id) => template.recommended.find((r) => r.id === familyOf(id))?.days ?? 14;
  const familyName = (id) => { const f = view.families.find((x) => x.id === familyOf(id)); return f ? f.fr : ''; };
  const city = geo.cities.find((c) => c.code === plan.city);
  const today = C.todayLocal();
  const past = plan.date && C.daysUntil(plan.date, today) < 0;

  // Les liens ne transmettent que des filtres non sensibles : aucune demande n'est envoyée automatiquement.
  const marketUrl = (id) => {
    const q = new URLSearchParams({ category: familyName(id), planner_family: familyOf(id) });
    if (id !== familyOf(id)) q.set('planner_specialty', id);
    if (city) { q.set('location_level', 'ville'); q.set('location_code', city.code); q.set('location_name', city.name); }
    return `${createPageUrl('Marketplace')}?${q}`;
  };
  const requestUrl = (id) => {
    const q = new URLSearchParams({ event_type: plan.type, planner_family: familyOf(id) });
    if (id !== familyOf(id)) q.set('planner_specialty', id);
    if (plan.date) q.set('event_date', plan.date);
    if (city) q.set('city', city.name);
    if (plan.guests) q.set('guests', String(plan.guests));
    return `${createPageUrl('PostRequest')}?${q}`;
  };

  const changeType = (typeId) => {
    const t = view.templates.find((x) => x.id === typeId);
    update({ type: typeId, selected: t.recommended.map((r) => r.id), booked: {}, done: {} });
  };

  const tasks = (() => {
    if (!plan.date) return [];
    return C.planTasks(plan, template, { specialties: view.specialties })
      .map((t) => (t.family ? { ...t, due: C.deadline(plan.date, leadDays(t.family)), title: label(t.family) } : { ...t, title: fr ? t.fr : t.en }))
      .sort((a, b) => a.due.localeCompare(b.due));
  })();
  const buckets = [['overdue', tr('À traiter rapidement', 'Handle promptly')], ['week', tr('Dans les 7 jours', 'Within 7 days')], ['month', tr('Dans les 30 jours', 'Within 30 days')], ['later', tr('Plus tard', 'Later')], ['done', tr('Terminé', 'Done')]];

  let totals = null; let budgetError = null;
  try { totals = C.totals(plan.budget, plan.rows); } catch (e) { budgetError = e.message; }
  const found = plan.selected.filter((id) => plan.booked[id]).length;
  const daysLeft = plan.date ? C.daysUntil(plan.date, today) : null;

  const setRow = (id, patch) => update({ rows: plan.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const num = (v) => (v === '' ? '' : Math.max(0, Math.trunc(Number(v))));
  const ids = new Set(plan.selected);
  const addable = view.families.map((f) => ({ f, items: [f, ...view.specialties.filter((s) => s.family === f.id)].filter((x) => !ids.has(x.id)) })).filter((g) => g.items.length);

  return (
    <div className="bg-[#F8F4EB] min-h-screen text-[#1F2937]">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <header className="mb-6">
          <h1 className="font-editorial text-3xl md:text-4xl text-[#14263C]">{tr('Planifier mon événement', 'Plan my event')}</h1>
          <p className="mt-2 max-w-2xl">{tr('Trois outils réunis : prestataires à trouver, calendrier des échéances et budget. Aucun compte requis.', 'Three tools in one: vendors to find, a deadline calendar and a budget. No account required.')}</p>
          <p className="mt-2 text-sm">{tr('Besoin d’idées ? ', 'Need ideas? ')}<Link className="underline text-[#8A5A1E]" to={createPageUrl('Inspiration')}>{tr('Parcourir Inspiration', 'Browse Inspiration')}</Link></p>
        </header>

        <div role="note" className="mb-4 flex gap-2 rounded-lg border border-[#A96B26]/40 bg-white p-3 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#8A5A1E]" aria-hidden />
          <p>{stored ? tr('Vos données restent uniquement sur cet appareil et ce navigateur. Les vider ou changer d’appareil les efface ; elles ne sont pas envoyées à EventCrafter.', 'Your data stays only on this device and browser. Clearing it or switching devices erases it; nothing is sent to EventCrafter.') : tr('Le stockage de ce navigateur est indisponible : vos modifications seront perdues à la fermeture de la page.', 'Browser storage is unavailable: your changes will be lost when you close the page.')}</p>
        </div>

        <section aria-label={tr('Mes événements', 'My events')} className="mb-4 flex flex-wrap items-end gap-2">
          <label className="grow min-w-[180px] text-sm">{tr('Événement en cours', 'Current event')}
            <select className={input} value={store.current} onChange={(e) => selectPlan(e.target.value)}>
              {store.plans.map((p, i) => <option key={p.id} value={p.id}>{`${i + 1}. ${fr ? view.templates.find((t) => t.id === p.type)?.fr : view.templates.find((t) => t.id === p.type)?.en}${p.date ? ` — ${p.date}` : ''}`}</option>)}
            </select>
          </label>
          <button className={secondary} onClick={() => addPlan(plan.type)}><Plus className="h-4 w-4" aria-hidden />{tr('Nouvel événement', 'New event')}</button>
          <button className={secondary} onClick={() => { if (window.confirm(tr('Supprimer cet événement de cet appareil ?', 'Delete this event from this device?'))) removePlan(plan.id); }}><Trash2 className="h-4 w-4" aria-hidden />{tr('Supprimer', 'Delete')}</button>
        </section>

        <section aria-label={tr('Mon événement', 'My event')} className="mb-6 grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm">{tr('Type d’événement', 'Event type')}
            <select className={input} value={plan.type} onChange={(e) => changeType(e.target.value)}>
              {[...new Set(view.templates.map((t) => (fr ? t.groupFR : t.groupEN)))].map((g) => (
                <optgroup key={g} label={g}>{view.templates.filter((t) => (fr ? t.groupFR : t.groupEN) === g).map((t) => <option key={t.id} value={t.id}>{fr ? t.fr : t.en}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <label className="text-sm">{tr('Date', 'Date')}
            <input className={input} type="date" min={today} value={plan.date} onChange={(e) => update({ date: e.target.value })} />
          </label>
          <label className="text-sm">{tr('Ville', 'City')}
            <select className={input} value={plan.city} onChange={(e) => update({ city: e.target.value })}>
              <option value="">{tr('Choisir', 'Choose')}</option>
              {[...geo.cities].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.code || c.id} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm">{tr('Invités', 'Guests')}
            <input className={input} type="number" min="0" step="1" inputMode="numeric" value={plan.guests} onChange={(e) => update({ guests: num(e.target.value) })} />
          </label>
          <label className="text-sm">{tr('Budget global (FCFA, facultatif)', 'Overall budget (FCFA, optional)')}
            <input className={input} type="number" min="0" step="1" inputMode="numeric" value={plan.budget} onChange={(e) => update({ budget: num(e.target.value) })} />
          </label>
          {past && <p className="sm:col-span-2 lg:col-span-5 text-sm text-red-700" role="alert">{tr('Cette date est passée : les échéances sont à revoir.', 'This date has passed: please review the deadlines.')}</p>}
        </section>

        <div className="mb-4 grid grid-cols-3 gap-2 text-center text-sm" aria-live="polite">
          <div className="rounded-lg bg-white p-3"><small>{tr('Prestataires trouvés', 'Vendors found')}</small><strong className="block text-lg">{found}/{plan.selected.length}</strong></div>
          <div className="rounded-lg bg-white p-3"><small>{tr('Jours restants', 'Days left')}</small><strong className="block text-lg">{daysLeft === null ? '—' : daysLeft < 0 ? tr('Passé', 'Past') : daysLeft}</strong></div>
          <div className="rounded-lg bg-white p-3"><small>{tr('Budget disponible', 'Available budget')}</small><strong className="block text-lg">{totals ? fmt(totals.available) : '—'}</strong></div>
        </div>

        <div role="tablist" aria-label={tr('Outils', 'Tools')} className="mb-4 flex gap-2 overflow-x-auto">
          {[['vendors', Users, tr('Prestataires', 'Vendors')], ['calendar', Calendar, tr('Calendrier', 'Calendar')], ['budget', Wallet, tr('Budget', 'Budget')]].map(([k, Icon, name]) => (
            <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} onClick={() => setTab(k)}
              className={`${btn} shrink-0 ${tab === k ? 'bg-[#14263C] text-white' : 'bg-white text-[#14263C] border border-[#14263C]/30'}`}><Icon className="h-4 w-4" aria-hidden />{name}</button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="rounded-xl bg-white p-4 shadow-sm">
          {tab === 'vendors' && (
            <div>
              <h2 className="font-editorial text-xl text-[#14263C]">{tr('Ma liste de prestataires', 'My vendor checklist')}</h2>
              <p className="mb-3 text-sm">{tr('Recommandations indicatives, modifiables selon votre événement.', 'Indicative recommendations, adjustable for your event.')}</p>
              <ul className="divide-y">
                {plan.selected.map((id) => (
                  <li key={id} className="flex flex-wrap items-center gap-2 py-3">
                    <label className="flex min-h-[44px] grow items-center gap-3">
                      <input type="checkbox" className="h-5 w-5" checked={!!plan.booked[id]} onChange={(e) => update({ booked: { ...plan.booked, [id]: e.target.checked } })} />
                      <span>{label(id)}<small className="block text-[#1F2937]/70">{tr('À contacter vers le ', 'Contact by ')}{plan.date ? C.deadline(plan.date, leadDays(id)) : `${leadDays(id)} ${tr('jours avant', 'days before')}`}</small></span>
                    </label>
                    <Link className={secondary} to={marketUrl(id)}>{tr('Voir les prestataires', 'Find vendors')}</Link>
                    <Link className={secondary} to={requestUrl(id)}>{tr('Publier une demande', 'Post a request')}</Link>
                    <button className={secondary} aria-label={`${tr('Retirer', 'Remove')} ${label(id)}`} onClick={() => update({ selected: plan.selected.filter((x) => x !== id) })}>×</button>
                  </li>
                ))}
              </ul>
              <label className="mt-3 block text-sm">{tr('Ajouter une famille ou une spécialité', 'Add a family or specialty')}
                <select className={input} value="" onChange={(e) => e.target.value && update({ selected: [...plan.selected, e.target.value] })}>
                  <option value="">{tr('Choisir…', 'Choose…')}</option>
                  {addable.map(({ f, items }) => <optgroup key={f.id} label={fr ? f.fr : f.en}>{items.map((x) => <option key={x.id} value={x.id}>{fr ? x.fr : x.en}</option>)}</optgroup>)}
                </select>
              </label>
            </div>
          )}

          {tab === 'calendar' && (
            <div>
              <h2 className="font-editorial text-xl text-[#14263C]">{tr('Mon calendrier', 'My timeline')}</h2>
              {!plan.date ? <p className="mt-2">{tr('Indiquez la date de l’événement pour calculer les échéances.', 'Choose the event date to calculate deadlines.')}</p> : buckets.map(([k, name]) => {
                const list = tasks.filter((t) => C.bucket(t.due, today, t.done) === k);
                return list.length ? (
                  <div key={k} className="mt-4"><h3 className="font-semibold">{name}</h3>
                    <ul className="divide-y">{list.map((t) => (
                      <li key={t.id} className="flex items-center gap-3 py-2">
                        <input aria-label={t.title} className="h-5 w-5" type="checkbox" checked={t.done}
                          onChange={(e) => (t.family ? update({ booked: { ...plan.booked, [t.family]: e.target.checked } }) : update({ done: { ...plan.done, [t.id]: e.target.checked } }))} />
                        <span className="grow">{t.title}</span><time dateTime={t.due} className="text-sm">{t.due}</time>
                      </li>))}</ul>
                  </div>) : null;
              })}
            </div>
          )}

          {tab === 'budget' && (
            <div>
              <h2 className="font-editorial text-xl text-[#14263C]">{tr('Mon budget', 'My budget')}</h2>
              {budgetError && <p role="alert" className="my-2 text-sm text-red-700">{tr('Un montant est incohérent (payé supérieur au total, ou statut « Payé » sans montant convenu).', 'An amount is inconsistent (paid exceeds the total, or “Paid” without an agreed amount).')}</p>}
              {totals && (
                <dl className="my-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-5">
                  {[[tr('Estimé', 'Estimated'), totals.planned], [tr('Convenu', 'Agreed'), totals.confirmed], [tr('Payé', 'Paid'), totals.paid], [tr('Prévision', 'Forecast'), totals.forecast], [tr('Disponible', 'Available'), totals.available]].map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-[#F8F4EB] p-2"><dt>{k}</dt><dd className="font-semibold">{fmt(v)}</dd></div>))}
                </dl>
              )}
              {totals && totals.available !== null && totals.available < 0 && <p className="mb-2 text-sm text-red-700" role="alert">{tr('Le budget est dépassé.', 'The budget is exceeded.')}</p>}
              <ul className="space-y-3">
                {plan.rows.map((r) => (
                  <li key={r.id} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="text-sm">{tr('Poste', 'Item')}<input className={input} value={r.name} onChange={(e) => setRow(r.id, { name: e.target.value })} /></label>
                    <label className="text-sm">{tr('Estimé', 'Estimate')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={r.estimate} onChange={(e) => setRow(r.id, { estimate: num(e.target.value) })} /></label>
                    <label className="text-sm">{tr('Convenu', 'Agreed')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={r.agreed} onChange={(e) => setRow(r.id, { agreed: num(e.target.value) })} /></label>
                    <label className="text-sm">{tr('Payé', 'Paid')}<input className={input} type="number" min="0" step="1" inputMode="numeric" value={r.paid} onChange={(e) => setRow(r.id, { paid: num(e.target.value) })} /></label>
                    <label className="text-sm">{tr('Statut', 'Status')}
                      <select className={input} value={r.status} onChange={(e) => setRow(r.id, { status: e.target.value })}>{STATUSES.map(([v, f, e]) => <option key={v} value={v}>{fr ? f : e}</option>)}</select>
                    </label>
                    <button className={`${secondary} sm:col-span-2 lg:col-span-5`} onClick={() => update({ rows: plan.rows.filter((x) => x.id !== r.id) })}><Trash2 className="h-4 w-4" aria-hidden />{tr('Retirer ce poste', 'Remove this item')}</button>
                  </li>))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={primary} onClick={() => update({ rows: [...plan.rows, { id: newId(), name: '', estimate: '', agreed: '', paid: 0, status: 'find' }] })}><Plus className="h-4 w-4" aria-hidden />{tr('Ajouter un poste', 'Add an item')}</button>
                <Link className={secondary} to={createPageUrl('BudgetTool')}>{tr('Outil de budget détaillé', 'Detailed budget tool')}</Link>
                <Link className={secondary} to={createPageUrl('GuestManager')}>{tr('Gérer mes invités', 'Manage my guests')}</Link>
              </div>
              <p className="mt-3 text-xs">{tr('Montants en FCFA (XAF), entiers. Prévision = montant convenu, sinon estimation.', 'Amounts in FCFA (XAF), whole numbers. Forecast = agreed amount, otherwise estimate.')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
