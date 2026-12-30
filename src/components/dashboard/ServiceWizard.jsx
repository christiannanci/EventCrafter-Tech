import { EVENT_TYPES, LEGACY_EVENT_TYPES } from '@/components/eventTypes';
import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronUp, ChevronDown, Trash2, Loader2, ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import SuggestServiceTypeDialog from '@/components/SuggestServiceTypeDialog';
import { useLanguage } from '@/components/LanguageContext';
import { Ville } from '@/api/entities';
import { PRICE_MODES, PRICE_UNITS, validateStep, isDuplicateTitle } from '@/components/dashboard/serviceCore';

// Identifiants stables (ils servent de filtres cote clients) ; seuls les libelles changent.

const TXT = {
  fr: {
    title: (edit) => (edit ? 'Modifier le service' : 'Ajouter un service'),
    steps: ['Identité', 'Prix et zone', 'Portfolio et détails', 'Aperçu et publication'],
    back: 'Retour', next: 'Continuer', cancel: 'Quitter', saveDraft: 'Enregistrer le brouillon', publish: 'Publier', update: 'Enregistrer et publier', saving: 'Enregistrement…',
    name: 'Titre du service', namePh: 'ex. Traiteur pour mariages et réceptions', family: 'Famille', pickFamily: 'Choisir une famille', specialties: 'Spécialités', events: 'Types d’événements',
    mode: 'Tarification', modes: { quote: 'Sur devis', fixed: 'Prix fixe', from: 'À partir de', range: 'Fourchette' },
    unit: 'Unité', pickUnit: 'Choisir', units: { event: 'par événement', person: 'par personne', hour: 'par heure', day: 'par jour', item: 'par article', trip: 'par trajet' },
    min: 'Montant (FCFA)', max: 'Montant maximum (FCFA)', quoteHint: 'Aucun prix affiché : le client demande un devis.',
    zone: 'Zone d’intervention', level: 'Niveau', city: 'Ville', region: 'Région', hood: 'Quartier (facultatif)', remote: 'Service possible à distance', moreCities: 'Autres villes desservies (liste officielle)', addCity: 'Ajouter une ville', removeCity: 'Retirer', fromProfile: 'Valeurs reprises de votre profil, modifiables pour ce service.',
    levels: { country: 'Pays', region: 'Région', ville: 'Ville', quartier: 'Quartier' },
    desc: 'Description générale', details: 'Prestations incluses', terms: 'Conditions', deposit: 'Acompte', lead: 'Délais', depositPh: 'ex. 30 % à la réservation', leadPh: 'ex. réserver 2 semaines à l’avance',
    cover: 'Photo de couverture', gallery: 'Galerie (3 photos récentes recommandées)', video: 'Vidéo (facultative)', add: 'Ajouter', change: 'Changer', rights: 'Je confirme avoir le droit d’utiliser ces photos et vidéos.',
    photoNote: 'Utilisez des photos réelles de vos prestations ; indiquez-le si une image est une illustration.',
    previewNote: 'Aperçu de votre fiche. Rien n’est visible des clients avant « Publier ».', priceQuote: 'Sur devis', edit: 'Modifier', status: 'Statut', draftS: 'Brouillon (non visible)', pubS: 'Sera publié',
    errors: { title: 'Titre de 5 caractères minimum.', titleLong: 'Titre : 100 caractères maximum.', family: 'Choisissez une famille.', specialty: 'Choisissez au moins une spécialité.', eventTypes: 'Choisissez au moins un type d’événement.', mode: 'Choisissez une tarification.', priceMin: 'Montant : nombre entier positif ou nul.', unit: 'Choisissez l’unité.', priceMax: 'Le maximum doit être supérieur ou égal au minimum.', zone: 'Indiquez une ville, ou cochez « à distance ».', description: 'Description de 20 caractères minimum.', descriptionLong: 'Description : 1000 caractères maximum.', rights: 'Confirmez les droits sur vos photos.', dup: 'Vous avez déjà un service avec ce titre.' },
  },
  en: {
    title: (edit) => (edit ? 'Edit service' : 'Add a service'),
    steps: ['Identity', 'Price & area', 'Portfolio & details', 'Preview & publish'],
    back: 'Back', next: 'Continue', cancel: 'Leave', saveDraft: 'Save draft', publish: 'Publish', update: 'Save and publish', saving: 'Saving…',
    name: 'Service title', namePh: 'e.g. Caterer for weddings and receptions', family: 'Family', pickFamily: 'Choose a family', specialties: 'Specialties', events: 'Event types',
    mode: 'Pricing', modes: { quote: 'On quote', fixed: 'Fixed price', from: 'From', range: 'Range' },
    unit: 'Unit', pickUnit: 'Choose', units: { event: 'per event', person: 'per person', hour: 'per hour', day: 'per day', item: 'per item', trip: 'per trip' },
    min: 'Amount (FCFA)', max: 'Maximum amount (FCFA)', quoteHint: 'No price shown: clients ask for a quote.',
    zone: 'Area served', level: 'Level', city: 'City', region: 'Region', hood: 'Neighbourhood (optional)', moreCities: 'Other cities served (official list)', addCity: 'Add a city', removeCity: 'Remove', remote: 'Can be provided remotely', fromProfile: 'Values taken from your profile, editable for this service.',
    levels: { country: 'Country', region: 'Region', ville: 'City', quartier: 'Neighbourhood' },
    desc: 'General description', details: 'Included services', terms: 'Terms', deposit: 'Deposit', lead: 'Lead time', depositPh: 'e.g. 30% at booking', leadPh: 'e.g. book 2 weeks ahead',
    cover: 'Cover photo', gallery: 'Gallery (3 recent photos recommended)', video: 'Video (optional)', add: 'Add', change: 'Change', rights: 'I confirm I have the right to use these photos and videos.',
    photoNote: 'Use real photos of your work; say so if an image is an illustration.',
    previewNote: 'Preview of your listing. Nothing is visible to clients before “Publish”.', priceQuote: 'On quote', edit: 'Edit', status: 'Status', draftS: 'Draft (not visible)', pubS: 'Will be published',
    errors: { title: 'Title: 5 characters minimum.', titleLong: 'Title: 100 characters maximum.', family: 'Choose a family.', specialty: 'Choose at least one specialty.', eventTypes: 'Choose at least one event type.', mode: 'Choose a pricing mode.', priceMin: 'Amount: a whole number, zero or more.', unit: 'Choose the unit.', priceMax: 'Maximum must be at least the minimum.', zone: 'Enter a city, or tick “remote”.', description: 'Description: 20 characters minimum.', descriptionLong: 'Description: 1000 characters maximum.', rights: 'Confirm you hold the rights to your photos.', dup: 'You already have a service with this title.' },
  },
};

const Field = ({ label, children, hint }) => (
  <div className="space-y-1">
    <label className="text-sm font-medium text-stone-700">{label}</label>
    {children}
    {hint && <p className="text-xs text-stone-500">{hint}</p>}
  </div>
);

export default function ServiceWizard({ value: s, setValue: setS, serviceTypes, allFunctions, services, editingService, onSave, onCancel, uploadImage, uploadVideo, saving }) {
  const { language } = useLanguage();
  const L = TXT[language === 'en' ? 'en' : 'fr'];
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState([]);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState('');
  const [cityNames, setCityNames] = useState([]);
  useEffect(() => { Ville.list().then((l) => setCityNames([...new Set((l || []).filter((v) => v && v.name && v.status !== 'rejected').map((v) => v.name))].sort((a, b) => a.localeCompare(b)))).catch(() => {}); }, []);

  const set = (patch) => setS((prev) => ({ ...prev, ...patch }));
  const specialties = allFunctions.filter((f) => f.service_type_code === s.service_type_code);
  const toggle = (key, v) => set({ [key]: (s[key] || []).includes(v) ? s[key].filter((x) => x !== v) : [...(s[key] || []), v] });
  const run = (n) => {
    const e = validateStep(n, s, { hasSpecialties: specialties.length > 0 });
    if (n === 1 && isDuplicateTitle(s.title, services, editingService?.id)) e.push('dup');
    return e;
  };
  const go = (n) => {
    if (n > step) { const e = run(step); setErrors(e); if (e.length) return; } else setErrors([]);
    setStep(n);
    window.scrollTo?.({ top: 0 });
  };
  const publish = () => {
    for (const n of [1, 2, 3]) { const e = run(n); if (e.length) { setErrors(e); setStep(n); return; } }
    if ((s.image_url || (s.gallery_urls || []).length) && !rights) { setErrors(['rights']); return; }
    onSave(true);
  };
  const draft = () => { const e = [...validateStep(1, s, { hasSpecialties: false }).filter((c) => c === 'title' || c === 'family' || c === 'titleLong')]; if (isDuplicateTitle(s.title, services, editingService?.id)) e.push('dup'); setErrors(e); if (e.length) { setStep(1); return; } onSave(false); };
  const upload = async (kind, file, after) => {
    if (!file) return;
    setBusy(kind);
    try { const url = await (kind === 'video' ? uploadVideo(file) : uploadImage(file)); if (url) after(url); } finally { setBusy(''); }
  };
  const move = (i, d) => { const g = [...(s.gallery_urls || [])]; const j = i + d; if (j < 0 || j >= g.length) return; [g[i], g[j]] = [g[j], g[i]]; set({ gallery_urls: g }); };

  const err = (code) => errors.includes(code) && <p role="alert" className="text-sm text-red-700">{L.errors[code]}</p>;
  const family = serviceTypes.find((t) => t.code_service === s.service_type_code);
  const priceText = (s.price_mode || 'quote') === 'quote' ? L.priceQuote
    : `${s.price_mode === 'from' ? (language === 'en' ? 'From ' : 'À partir de ') : ''}${Number(s.price_min).toLocaleString('fr-FR')}${s.price_mode === 'range' ? ` – ${Number(s.price_max).toLocaleString('fr-FR')}` : ''} FCFA ${L.units[s.price_unit] || ''}`;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#14263C]">{L.title(!!editingService)}</h1>
        <Button type="button" variant="ghost" onClick={onCancel}>{L.cancel}</Button>
      </div>
      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Progression">
        {L.steps.map((n, i) => (
          <li key={n}>
            <button type="button" onClick={() => go(i + 1)} aria-current={step === i + 1 ? 'step' : undefined} className="w-full text-left min-h-[44px]">
              <span className={`block h-1.5 rounded-full ${step >= i + 1 ? 'bg-[#C2410C]' : 'bg-stone-200'}`} />
              <span className={`block mt-1 text-xs sm:text-sm ${step === i + 1 ? 'font-semibold text-[#14263C]' : 'text-stone-500'}`}>{i + 1}. {n}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-6 space-y-5">
        {step === 1 && (<>
          <Field label={L.name}><Input value={s.title} maxLength={100} placeholder={L.namePh} onChange={(e) => set({ title: e.target.value })} />{err('title')}{err('titleLong')}{err('dup')}</Field>
          <Field label={L.family}>
            <Select value={s.service_type_code || ''} onValueChange={(code) => { const t = serviceTypes.find((x) => x.code_service === code); set({ service_type_code: code, category: t?.name || '', function_codes: [] }); }}>
              <SelectTrigger><SelectValue placeholder={L.pickFamily} /></SelectTrigger>
              <SelectContent>{serviceTypes.map((t) => <SelectItem key={t.id} value={t.code_service}>{language === 'en' && t.name_en ? t.name_en : t.name}</SelectItem>)}</SelectContent>
            </Select>
            {err('family')}
          </Field>
          {specialties.length > 0 && (
            <Field label={L.specialties}>
              <div className="grid sm:grid-cols-2 gap-1 border rounded-md p-2 max-h-56 overflow-y-auto bg-white">
                {specialties.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 min-h-[44px] px-1 text-sm cursor-pointer">
                    <input type="checkbox" className="h-4 w-4" checked={(s.function_codes || []).includes(f.code)} onChange={() => toggle('function_codes', f.code)} />
                    {language === 'en' && f.name_en ? f.name_en : f.name}
                  </label>
                ))}
              </div>
              {err('specialty')}
            </Field>
          )}
          <div className="flex justify-end"><SuggestServiceTypeDialog onSubmitted={() => {}} /></div>
          <Field label={L.events}>
            <div className="border rounded-md p-2 bg-white space-y-2">
              {[...new Set(EVENT_TYPES.map((x) => (language === 'en' ? x[4] : x[3])))].map((g) => (
                <fieldset key={g}>
                  <legend className="text-xs font-semibold text-stone-500 px-1">{g}</legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {EVENT_TYPES.filter((x) => (language === 'en' ? x[4] : x[3]) === g).map(([id, fr, en]) => (
                      <label key={id} className="flex items-center gap-2 min-h-[44px] px-1 text-sm cursor-pointer">
                        <input type="checkbox" className="h-4 w-4" checked={(s.supported_event_types || []).includes(id)} onChange={() => toggle('supported_event_types', id)} />
                        {language === 'en' ? en : fr}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              {(s.supported_event_types || []).filter((id) => LEGACY_EVENT_TYPES[id]).length > 0 && (
                <fieldset>
                  <legend className="text-xs font-semibold text-stone-500 px-1">{language === 'en' ? 'Previously selected' : 'Choisis précédemment'}</legend>
                  {(s.supported_event_types || []).filter((id) => LEGACY_EVENT_TYPES[id]).map((id) => (
                    <label key={id} className="flex items-center gap-2 min-h-[44px] px-1 text-sm cursor-pointer">
                      <input type="checkbox" className="h-4 w-4" checked onChange={() => toggle('supported_event_types', id)} />
                      {language === 'en' ? LEGACY_EVENT_TYPES[id][1] : LEGACY_EVENT_TYPES[id][0]}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
            {err('eventTypes')}
          </Field>
        </>)}

        {step === 2 && (<>
          <Field label={L.mode}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRICE_MODES.map((m) => (
                <button key={m} type="button" aria-pressed={(s.price_mode || 'quote') === m} onClick={() => set({ price_mode: m })}
                  className={`min-h-[44px] rounded-lg border px-2 text-sm font-medium ${(s.price_mode || 'quote') === m ? 'border-[#C2410C] bg-orange-50 text-[#9A3412]' : 'border-stone-300 bg-white'}`}>{L.modes[m]}</button>
              ))}
            </div>
            {err('mode')}
          </Field>
          {(s.price_mode || 'quote') === 'quote' ? <p className="text-sm text-stone-600">{L.quoteHint}</p> : (
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label={L.min}><Input inputMode="numeric" type="number" min="0" step="1" value={s.price_min ?? ''} onChange={(e) => set({ price_min: e.target.value })} />{err('priceMin')}</Field>
              {s.price_mode === 'range' && <Field label={L.max}><Input inputMode="numeric" type="number" min="0" step="1" value={s.price_max ?? ''} onChange={(e) => set({ price_max: e.target.value })} />{err('priceMax')}</Field>}
              <Field label={L.unit}>
                <Select value={s.price_unit || ''} onValueChange={(v) => set({ price_unit: v })}>
                  <SelectTrigger><SelectValue placeholder={L.pickUnit} /></SelectTrigger>
                  <SelectContent>{PRICE_UNITS.map((u) => <SelectItem key={u} value={u}>{L.units[u]}</SelectItem>)}</SelectContent>
                </Select>
                {err('unit')}
              </Field>
            </div>
          )}
          <h2 className="font-semibold pt-2">{L.zone}</h2>
          <p className="text-xs text-stone-500 -mt-3">{L.fromProfile}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={L.level}>
              <Select value={['country', 'region', 'ville', 'quartier'].includes(s.availability_level) ? s.availability_level : 'ville'} onValueChange={(v) => set({ availability_level: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(L.levels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label={L.city}><Input value={s.city || ''} onChange={(e) => set({ city: e.target.value })} /></Field>
            <Field label={L.region}><Input value={s.region || ''} onChange={(e) => set({ region: e.target.value })} /></Field>
            <Field label={L.hood}><Input value={s.neighborhood_code || ''} onChange={(e) => set({ neighborhood_code: e.target.value })} /></Field>
          </div>
          <label className="flex items-center gap-2 min-h-[44px] text-sm cursor-pointer"><input type="checkbox" className="h-4 w-4" checked={!!s.remote_service} onChange={(e) => set({ remote_service: e.target.checked })} />{L.remote}</label>
          <Field label={L.moreCities}>
            <div className="flex flex-wrap gap-2 mb-2">
              {(s.zone_cities || []).map((c) => (
                <button key={c} type="button" onClick={() => set({ zone_cities: (s.zone_cities || []).filter((x) => x !== c) })} aria-label={`${L.removeCity} ${c}`}
                  className="min-h-[44px] rounded-full border border-stone-300 bg-white px-3 text-sm">{c} ✕</button>
              ))}
            </div>
            <Select value="" onValueChange={(v) => v && !(s.zone_cities || []).includes(v) && set({ zone_cities: [...(s.zone_cities || []), v] })}>
              <SelectTrigger><SelectValue placeholder={L.addCity} /></SelectTrigger>
              <SelectContent>{cityNames.filter((c) => c !== (s.city || '') && !(s.zone_cities || []).includes(c)).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {err('zone')}
        </>)}

        {step === 3 && (<>
          <Field label={L.desc}><Textarea className="h-28" maxLength={1000} value={s.description || ''} onChange={(e) => set({ description: e.target.value })} />{err('description')}{err('descriptionLong')}</Field>
          <Field label={L.details}><Textarea className="h-24" value={s.description_details || ''} onChange={(e) => set({ description_details: e.target.value })} /></Field>
          <Field label={L.terms}><Textarea className="h-20" value={s.description_terms || ''} onChange={(e) => set({ description_terms: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={L.deposit}><Input placeholder={L.depositPh} value={s.deposit_note || ''} onChange={(e) => set({ deposit_note: e.target.value })} /></Field>
            <Field label={L.lead}><Input placeholder={L.leadPh} value={s.lead_time || ''} onChange={(e) => set({ lead_time: e.target.value })} /></Field>
          </div>
          <p className="text-xs text-stone-600">{L.photoNote}</p>
          <Field label={L.cover}>
            <div className="flex items-center gap-3">
              {s.image_url && <img src={s.image_url} alt="" className="w-24 h-16 object-cover rounded" />}
              <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border bg-white cursor-pointer text-sm">
                {busy === 'cover' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}{s.image_url ? L.change : L.add}
                <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { upload('cover', e.target.files?.[0], (url) => set({ image_url: url })); e.target.value = ''; }} />
              </label>
            </div>
          </Field>
          <Field label={L.gallery}>
            <ul className="space-y-2">
              {(s.gallery_urls || []).map((u, i) => (
                <li key={u} className="flex items-center gap-2">
                  <img src={u} alt="" className="w-20 h-14 object-cover rounded" />
                  <Button type="button" variant="outline" size="icon" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp className="w-4 h-4" /></Button>
                  <Button type="button" variant="outline" size="icon" aria-label="Descendre" disabled={i === (s.gallery_urls || []).length - 1} onClick={() => move(i, 1)}><ChevronDown className="w-4 h-4" /></Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Retirer" onClick={() => set({ gallery_urls: s.gallery_urls.filter((x) => x !== u) })}><Trash2 className="w-4 h-4 text-red-600" /></Button>
                </li>
              ))}
            </ul>
            <label className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border bg-white cursor-pointer text-sm">
              {busy === 'gallery' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}{L.add}
              <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { upload('gallery', e.target.files?.[0], (url) => set({ gallery_urls: [...(s.gallery_urls || []), url] })); e.target.value = ''; }} />
            </label>
          </Field>
          <Field label={L.video}>
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border bg-white cursor-pointer text-sm">
              {busy === 'video' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}{s.video_url ? L.change : L.add}
              <input type="file" accept="video/*" className="sr-only" disabled={!!busy} onChange={(e) => { upload('video', e.target.files?.[0], (url) => set({ video_url: url })); e.target.value = ''; }} />
            </label>
            {s.video_url && <p className="text-xs text-green-700 flex items-center gap-1"><Check className="w-3 h-3" />OK</p>}
          </Field>
        </>)}

        {step === 4 && (<>
          <p className="text-sm text-stone-600">{L.previewNote}</p>
          <div className="rounded-xl border bg-white overflow-hidden">
            {s.image_url ? <img src={s.image_url} alt="" className="w-full aspect-video object-cover" /> : <div className="aspect-video bg-stone-100" />}
            <div className="p-4 space-y-1">
              <h2 className="font-editorial text-xl font-bold">{s.title}</h2>
              <p className="text-sm text-stone-600">{family?.name}{(s.function_codes || []).length ? ' · ' + specialties.filter((f) => s.function_codes.includes(f.code)).map((f) => f.name).join(', ') : ''}</p>
              <p className="font-semibold text-[#8A5A1E]">{priceText}</p>
              <p className="text-sm text-stone-600">{s.remote_service ? '🌐 ' : ''}{[s.neighborhood_code, s.city, s.region].filter(Boolean).join(', ')}</p>
              <p className="text-sm pt-2 whitespace-pre-line">{s.description}</p>
              {(s.gallery_urls || []).length > 0 && <div className="flex gap-2 pt-2 overflow-x-auto">{s.gallery_urls.map((u) => <img key={u} src={u} alt="" className="w-24 h-16 object-cover rounded" />)}</div>}
            </div>
          </div>
          <p className="text-sm"><b>{L.status} :</b> {editingService && editingService.is_hidden === false ? L.pubS : L.draftS} → {L.pubS.toLowerCase()}</p>
          <div className="flex flex-wrap gap-2">{L.steps.slice(0, 3).map((n, i) => <Button key={n} type="button" size="sm" variant="outline" onClick={() => go(i + 1)}>{L.edit} : {n}</Button>)}</div>
          {(s.image_url || (s.gallery_urls || []).length > 0) && (
            <label className="flex items-start gap-2 text-sm cursor-pointer"><input type="checkbox" className="h-4 w-4 mt-0.5" checked={rights} onChange={(e) => setRights(e.target.checked)} />{L.rights}</label>
          )}
          {err('rights')}
        </>)}
      </div>

      <div className="mt-8 flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
        <div className="flex gap-2">
          {step > 1 && <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => go(step - 1)}><ArrowLeft className="w-4 h-4 mr-1" />{L.back}</Button>}
          <Button type="button" variant="ghost" className="min-h-[44px]" disabled={saving} onClick={draft}>{L.saveDraft}</Button>
        </div>
        {step < 4
          ? <Button type="button" className="min-h-[44px] bg-[#C2410C] hover:bg-[#9A3412]" onClick={() => go(step + 1)}>{L.next}<ArrowRight className="w-4 h-4 ml-1" /></Button>
          : <Button type="button" className="min-h-[44px] bg-[#C2410C] hover:bg-[#9A3412]" disabled={saving || !!busy} onClick={publish}>{saving ? L.saving : (editingService ? L.update : L.publish)}</Button>}
      </div>
    </div>
  );
}
