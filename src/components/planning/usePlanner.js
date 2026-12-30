import { useCallback, useEffect, useMemo, useState } from 'react';
import { ServiceType, Region, Ville, Departement } from '@/api/entities';
import { createPlan } from './planningCore';

const KEY = 'ec_planner_v1';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let configCache = null;
async function loadConfig() {
  if (configCache) return configCache;
  const r = await fetch('/planning/Planning_Config.json');
  if (!r.ok) throw new Error('configuration introuvable');
  configCache = await r.json();
  return configCache;
}

function readStore() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && Array.isArray(v.plans) && v.plans.length && v.plans.some((p) => p.id === v.current)) return { store: v, stored: true };
  } catch { /* stockage indisponible ou corrompu : on repart d'un plan vide */ }
  return { store: { current: null, plans: [] }, stored: true };
}

// Catalogue partage (Outils + Publier une demande) : 25 modeles, familles actives de la base, geographie du Marche.
export function usePlanningCatalog() {
  const [config, setConfig] = useState(null);
  const [activeIds, setActiveIds] = useState(null);
  const [geo, setGeo] = useState({ regions: [], cities: [], depts: [] });
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    loadConfig().then((c) => alive && setConfig(c)).catch((e) => alive && setError(e));
    ServiceType.list().then((list) => {
      if (!alive) return;
      const ids = (list || []).filter((t) => t.status === 'active' && /^F\d{2}$/.test(t.code_service || '')).map((t) => t.code_service);
      setActiveIds(ids.length ? new Set(ids) : null);
    }).catch(() => {});
    Promise.all([Region.list(), Ville.list(), Departement.list()]).then(([regions, cities, depts]) => {
      if (alive) setGeo({ regions: (regions || []).filter((r) => r.status !== 'rejected'), cities: (cities || []).filter((c) => c.status !== 'rejected'), depts: depts || [] });
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // F15 (reservee) et toute famille non active en base sont retirees des modeles.
  const view = useMemo(() => {
    if (!config) return null;
    const ok = (id) => (activeIds ? activeIds.has(id.slice(0, 3)) : id.slice(0, 3) !== 'F15');
    return {
      families: config.families.filter((f) => ok(f.id)),
      specialties: config.specialties.filter((s) => ok(s.family)),
      templates: config.templates.map((t) => ({ ...t, recommended: t.recommended.filter((r) => ok(r.id)) })),
    };
  }, [config, activeIds]);

  return { view, error, geo };
}

// Plans (un par evenement) stockes sur l'appareil.
export function usePlanner() {
  const { view, error, geo } = usePlanningCatalog();
  const [{ store, stored }, setState] = useState(readStore);

  // Premier plan cree des que la config est chargee.
  useEffect(() => {
    if (view && !store.plans.length) {
      const p = createPlan(newId(), view.templates[0]);
      setState({ store: { current: p.id, plans: [p] }, stored });
    }
  }, [view, store.plans.length, stored]);

  const persist = useCallback((next) => {
    let ok = true;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { ok = false; }
    setState({ store: next, stored: ok });
  }, []);

  const plan = store.plans.find((p) => p.id === store.current) || null;
  const update = useCallback((patch) => persist({ ...store, plans: store.plans.map((p) => (p.id === store.current ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch) } : p)) }), [store, persist]);
  const addPlan = useCallback((templateId) => {
    const t = view.templates.find((x) => x.id === templateId) || view.templates[0];
    const p = createPlan(newId(), t);
    persist({ current: p.id, plans: [...store.plans, p] });
  }, [view, store, persist]);
  const removePlan = useCallback((id) => {
    const rest = store.plans.filter((p) => p.id !== id);
    if (!rest.length) { persist({ current: null, plans: [] }); return; }
    persist({ current: rest[0].id, plans: rest });
  }, [store, persist]);
  const selectPlan = useCallback((id) => persist({ ...store, current: id }), [store, persist]);

  return { view, error, geo, store, stored, plan, update, addPlan, removePlan, selectPlan, newId };
}
