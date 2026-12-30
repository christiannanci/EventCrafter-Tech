import React, { useMemo, useState } from 'react';
import { Search, ChevronRight, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/components/LanguageContext';
import { createPageUrl } from '@/utils';
import { DirImage, DirBadge, DirCredits, useDirectoryAssets } from '@/components/directory/directoryAssets';

const FAMILY_CODE = /^F\d{2}$/;
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Annuaire par familles (service_type F01..F18) puis specialites (fonction F01-S01...).
// N'affiche rien tant que les familles ne sont pas en base : l'ancien affichage reste alors en place.
// Une famille approuvee s'affiche meme sans prestataire (etat vide + demande de prestataire).
export default function FamilyDirectory({ serviceTypes, functions, services = [], onPick, title, subtitle }) {
  const { language } = useLanguage();
  const en = language === 'en';
  const assets = useDirectoryAssets();
  const [query, setQuery] = useState('');
  const [openCode, setOpenCode] = useState(null);

  const families = useMemo(() => (serviceTypes || [])
    .filter((t) => FAMILY_CODE.test(t.code_service || '') && (!t.status || t.status === 'active'))
    .sort((a, b) => a.code_service.localeCompare(b.code_service))
    .map((t) => {
      const specs = (functions || [])
        .filter((f) => f.service_type_code === t.code_service && f.status === 'active')
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((f) => ({ ...f, label: (en && (f.name_en || assets?.specialties?.[f.code]?.label_en)) || f.name }));
      const mine = services.filter((s) => s.service_type_code === t.code_service);
      return { ...t, label: (en && t.name_en) || t.name, specs, vendorCount: mine.length, services: mine };
    }), [serviceTypes, functions, services, en, assets]);

  if (families.length === 0) return null;

  const q = norm(query);
  const shown = q
    ? families.filter((f) => norm(f.name).includes(q) || norm(f.name_en).includes(q) || f.specs.some((s) => norm(s.name).includes(q) || norm(s.label).includes(q) || norm(assets?.specialties?.[s.code]?.label_en).includes(q)))
    : families;
  const open = shown.find((f) => f.code_service === openCode) || (q && shown.length === 1 ? shown[0] : null);
  const specOf = (f) => (q ? f.specs.filter((s) => norm(s.name).includes(q) || norm(s.label).includes(q) || norm(assets?.specialties?.[s.code]?.label_en).includes(q)) : f.specs);

  const countSpec = (f, code) => f.services.filter((s) => Array.isArray(s.function_codes) && s.function_codes.includes(code)).length;
  const L = {
    search: en ? 'Search a service or specialty' : 'Rechercher un service ou une spécialité',
    visuals: en ? 'Visuals are AI-generated illustrations unless a credit is shown. They do not represent a listed provider.' : 'Visuels : illustrations générées par IA sauf crédit indiqué. Ils ne représentent pas un prestataire référencé.',
    specs: (n) => (en ? `${n} specialties` : `${n} spécialités`),
    vendors: (n) => (en ? `${n} provider${n > 1 ? 's' : ''}` : `${n} prestataire${n > 1 ? 's' : ''}`),
    none: en ? 'No provider listed yet' : 'Aucun prestataire pour le moment',
    all: en ? 'See all providers in this family' : 'Voir tous les prestataires de cette famille',
    empty: en ? 'No result for this search.' : 'Aucun résultat pour cette recherche.',
    emptyFam: en ? 'No provider yet in this family. Describe your need and we will look for one.' : 'Pas encore de prestataire dans cette famille. Décrivez votre besoin, nous chercherons pour vous.',
    request: en ? 'Post a request' : 'Publier une demande',
  };

  return (
    <div>
      {(title || subtitle) && (
        <div className="mb-6 sm:mb-8">
          {title && <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#14263C]">{title}</h2>}
          <div className="mt-2 h-0.5 w-12 bg-[#A96B26]" />
          {subtitle && <p className="mt-3 text-stone-600 max-w-2xl">{subtitle}</p>}
        </div>
      )}

      <div className="relative mb-6 max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={L.search}
          aria-label={L.search}
          className="w-full h-12 pl-9 pr-3 rounded-xl border border-stone-300 bg-white text-[#1F2937] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14263C]"
        />
      </div>

      {shown.length === 0 && <p className="text-stone-500 py-6">{L.empty}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-4">
        {shown.map((f) => {
          const active = open?.code_service === f.code_service;
          return (
            <button
              key={f.code_service}
              type="button"
              aria-expanded={active}
              aria-controls="family-detail"
              onClick={() => setOpenCode(active ? null : f.code_service)}
              className={`group relative text-left rounded-2xl overflow-hidden bg-white border transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14263C] motion-safe:hover:-translate-y-0.5 hover:shadow-md ${active ? 'border-[#A96B26] shadow-md' : 'border-stone-200'}`}
            >
              <span className="relative block">
                <DirImage kind="families" code={f.code_service} fallbackLabel={f.label} sizes="(min-width:1280px) 16vw, (min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw" className="w-full aspect-[3/2] object-cover" />
                <DirBadge kind="families" code={f.code_service} />
              </span>
              <div className="p-3">
                <div className="font-semibold text-sm sm:text-[15px] leading-snug text-[#14263C]">{f.label}</div>
                <div className="mt-1 text-xs text-stone-500">{L.specs(f.specs.length)} · {f.vendorCount > 0 ? L.vendors(f.vendorCount) : L.none}</div>
              </div>
            </button>
          );
        })}
      </div>

      {open && (
        <div id="family-detail" className="mt-6 rounded-2xl border border-[#A96B26]/30 bg-[#F8F4EB] p-4 sm:p-6 motion-safe:animate-in motion-safe:fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-editorial text-xl font-bold text-[#14263C]">{open.label}</h3>
            <button
              type="button"
              onClick={() => onPick && onPick({ familyName: open.name, familyCode: open.code_service })}
              className="inline-flex items-center gap-1 min-h-[44px] px-4 rounded-full bg-[#14263C] text-white text-sm font-medium hover:bg-[#1d3652] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A96B26]"
            >
              {L.all} <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {specOf(open).map((s) => {
              const n = countSpec(open, s.code);
              return (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => onPick && onPick({ familyName: open.name, familyCode: open.code_service, specialtyCode: s.code })}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-stone-200 text-left text-sm text-[#1F2937] hover:border-[#A96B26] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14263C]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="relative shrink-0 overflow-hidden rounded-md w-14 h-10 bg-stone-100">
                        <DirImage kind="specialties" code={s.code} fallbackLabel="" sizes="56px" className="w-14 h-10 object-cover" />
                      </span>
                      <span>{s.label}</span>
                    </span>
                    <span className="flex items-center gap-1 text-xs text-stone-500 whitespace-nowrap">{n > 0 ? n : ''}<ChevronRight className="w-4 h-4" aria-hidden="true" /></span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-stone-500">{L.visuals}</p>
          <DirCredits kind="specialties" codes={specOf(open).map((s) => s.code)} />
          {open.vendorCount === 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-stone-700">
              <span>{L.emptyFam}</span>
              <Link to={createPageUrl('PostRequest')} className="inline-flex items-center min-h-[44px] px-4 rounded-full border border-[#A96B26] text-[#A96B26] font-medium hover:bg-[#A96B26] hover:text-white">{L.request}</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
