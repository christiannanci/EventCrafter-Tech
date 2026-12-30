import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/apiClient';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, MessageCircle, UserPlus, Building2, PackagePlus, Eye, Rocket } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import useProviderCta from '@/hooks/useProviderCta';
import { PLAN_PRICES } from '@/config/plans';

const WA = 'https://wa.me/237670934378';
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f|\u00a0/g, ' ');

const TXT = {
  fr: {
    kicker: 'Espace prestataires',
    h1: 'Présentez votre savoir-faire aux organisateurs d’événements',
    lead: 'Créez votre fiche, publiez vos services et recevez des demandes qualifiées de clients au Cameroun. L’inscription est gratuite ; la visibilité dépend de votre fiche et de la pertinence de vos services.',
    cta: 'Créer mon compte prestataire',
    guide: 'Lire le guide du prestataire',
    benefitsT: 'Ce que vous obtenez',
    benefits: [
      ['Une fiche professionnelle', 'Votre activité, vos prestations, vos photos et vos zones d’intervention au même endroit.'],
      ['Des demandes détaillées', 'Date, lieu, nombre d’invités et budget quand le client les renseigne. Coordonnées protégées jusqu’à l’accès autorisé.'],
      ['Un tableau de bord simple', 'Services, demandes reçues, calendrier et abonnement depuis un seul espace, sur mobile comme sur ordinateur.'],
      ['Un service gratuit pour démarrer', 'Le plan Basic est gratuit. Aucune vente ni aucun client ne sont garantis.'],
    ],
    jobsT: 'Des métiers très variés',
    jobs: ['Traiteurs et pâtissiers', 'Décorateurs et fleuristes', 'Photographes et vidéastes', 'Animateurs, DJ et musiciens', 'Salles et lieux', 'Location de matériel et sonorisation', 'Mode et tissus', 'Organisateurs et coordinateurs', 'Sécurité, logistique et accueil'],
    ai: 'Illustration IA',
    stepsT: 'Comment ça marche',
    steps: [
      ['Créez votre compte', 'Email, téléphone et mot de passe, ou compte existant.'],
      ['Présentez votre activité', 'Nom commercial, zone d’intervention, logo et couverture.'],
      ['Ajoutez un service', 'Quatre étapes, brouillon enregistré à chaque pas.'],
      ['Publiez', 'Vérifiez l’aperçu puis publiez vous-même votre fiche.'],
    ],
    offersT: 'Formules',
    offersNote: 'Le compte, le service publié, la vérification de l’entreprise et la formule commerciale sont quatre choses distinctes. Le badge de vérification ne s’achète pas.',
    plans: [
      ['Basic', 'Gratuit', 'Fiche et services publiés, demandes de réservation.'],
      ['Premium', `${fmt(PLAN_PRICES.premium_monthly)} FCFA / mois`, 'Accès immédiat aux demandes, plus de visibilité.'],
      ['Gold', `${fmt(PLAN_PRICES.gold_monthly)} FCFA / mois`, 'Priorité sur les demandes à forte valeur.'],
    ],
    offersFoot: 'Les offres de lancement éventuelles et leurs conditions sont indiquées à l’inscription. Aucun prélèvement n’est fait sans votre confirmation.',
    helpT: 'Besoin d’aide ?',
    help: 'Notre équipe vous accompagne pour créer votre première fiche.',
    wa: 'Écrire sur WhatsApp',
    already: 'Déjà inscrit ?',
    login: 'Se connecter',
  },
  en: {
    kicker: 'Provider area',
    h1: 'Show your expertise to event organisers',
    lead: 'Create your profile, publish your services and receive qualified requests from clients in Cameroon. Signing up is free; visibility depends on your profile and how relevant your services are.',
    cta: 'Create my provider account',
    guide: 'Read the provider guide',
    benefitsT: 'What you get',
    benefits: [
      ['A professional profile', 'Your business, services, photos and areas served in one place.'],
      ['Detailed requests', 'Date, place, guest count and budget when the client provides them. Contact details stay protected until access is authorised.'],
      ['A simple dashboard', 'Services, incoming requests, calendar and subscription in one space, on mobile or desktop.'],
      ['A free way to start', 'The Basic plan is free. No sales or clients are guaranteed.'],
    ],
    jobsT: 'Many different trades',
    jobs: ['Caterers and pastry chefs', 'Decorators and florists', 'Photographers and videographers', 'MCs, DJs and musicians', 'Venues', 'Equipment rental and sound', 'Fashion and fabrics', 'Planners and coordinators', 'Security, logistics and hosting'],
    ai: 'AI illustration',
    stepsT: 'How it works',
    steps: [
      ['Create your account', 'Email, phone and password, or your existing account.'],
      ['Present your business', 'Trading name, area served, logo and cover.'],
      ['Add a service', 'Four steps, draft saved at each step.'],
      ['Publish', 'Check the preview, then publish your listing yourself.'],
    ],
    offersT: 'Plans',
    offersNote: 'The account, the published service, business verification and the commercial plan are four separate things. The verification badge cannot be bought.',
    plans: [
      ['Basic', 'Free', 'Published profile and services, booking requests.'],
      ['Premium', `${fmt(PLAN_PRICES.premium_monthly)} FCFA / month`, 'Immediate access to requests, more visibility.'],
      ['Gold', `${fmt(PLAN_PRICES.gold_monthly)} FCFA / month`, 'Priority on high-value requests.'],
    ],
    offersFoot: 'Any launch offers and their conditions are shown at sign-up. Nothing is charged without your confirmation.',
    helpT: 'Need help?',
    help: 'Our team will help you create your first listing.',
    wa: 'Message us on WhatsApp',
    already: 'Already registered?',
    login: 'Sign in',
  },
};

// Illustrations IA (pack Accueil/Marche, candidats en attente de validation finale par le proprietaire).
const VISUALS = [
  ['equipe', 'Équipe de professionnels préparant une réception.', 'Team of event professionals preparing a reception.'],
  ['organisatrice', 'Organisatrice discutant des préparatifs avec une famille dans un jardin.', 'Party planner discussing preparations with a family in a garden.'],
  ['traiteur', 'Traiteur servant un buffet lors d’une réception.', 'Caterer serving a buffet at a reception.'],
  ['photographe', 'Photographe professionnel couvrant une réception.', 'Professional photographer covering a reception.'],
  ['mode', 'Tailleur ajustant un costume de cérémonie.', 'Tailor fitting a formal suit.'],
  ['entrepreneur-handicap', 'Directrice artistique en fauteuil roulant examinant une installation événementielle avec son équipe.', 'Creative director using a wheelchair reviews an immersive event installation with her team.'],
  ['equipe-diverse', 'Collègues de différentes origines collaborant lors d’un atelier en plein air accessible.', 'Diverse colleagues collaborating at an accessible outdoor workshop.'],
  ['entrepreneure-experimentee', 'Des professionnels de location contrôlent des ventilateurs et appareils de refroidissement mobiles.', 'Rental professionals check portable fans and cooling units.'],
];

const ICONS = [UserPlus, Building2, PackagePlus, Rocket];

export default function BecomeProvider() {
  // Invitation d'un administrateur (?invite=jeton) : on n'affiche que le nom et la ville de cette invitation.
  const [invite, setInvite] = useState(null);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('invite');
    if (!token) return;
    supabase.rpc('get_vendor_invitation', { p_token: token }).then(({ data }) => { if (data && data[0]) setInvite(data[0]); }).catch(() => {});
  }, []);
  const { language } = useLanguage();
  const L = TXT[language === 'en' ? 'en' : 'fr'];
  const signup = useProviderCta();

  return (
    <div className="bg-[#F8F4EB] text-[#14263C]">
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-10 sm:pt-20">
        {invite && (
          <p role="status" className="mb-4 rounded-lg border border-[#A96B26]/40 bg-white px-4 py-3 text-sm">
            {language === 'en' ? `EventCrafter invites ${invite.business_name}${invite.city ? ` (${invite.city})` : ''} to create a provider profile. Nothing is published without your approval.` : `EventCrafter vous invite, ${invite.business_name}${invite.city ? ` (${invite.city})` : ''}, à créer votre fiche prestataire. Rien n’est publié sans votre accord.`}
          </p>
        )}
        <p className="text-sm font-semibold tracking-wide text-[#8A5A1E] uppercase">{L.kicker}</p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-bold mt-3 leading-tight">{L.h1}</h1>
        <p className="mt-5 text-base sm:text-lg text-stone-700 max-w-2xl">{L.lead}</p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <a href={signup} className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold">
            {L.cta} <ArrowRight className="w-4 h-4" />
          </a>
          <Link to="/guide-prestataire" className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full border border-[#14263C] text-[#14263C] font-semibold hover:bg-white">
            <BookOpen className="w-4 h-4" /> {L.guide}
          </Link>
        </div>
        <p className="mt-4 text-sm text-stone-600">{L.already} <a className="underline text-[#8A5A1E]" href="/Login">{L.login}</a></p>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="font-editorial text-2xl font-bold">{L.benefitsT}</h2>
        <div className="mt-5 grid sm:grid-cols-2 gap-4">
          {L.benefits.map(([t, d]) => (
            <div key={t} className="bg-white rounded-xl border border-stone-200 p-5">
              <h3 className="font-semibold">{t}</h3>
              <p className="text-sm text-stone-600 mt-1">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="font-editorial text-2xl font-bold">{L.jobsT}</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {L.jobs.map((j) => <li key={j} className="px-4 py-2 rounded-full bg-white border border-stone-200 text-sm">{j}</li>)}
        </ul>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8" aria-label={L.jobsT}>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {VISUALS.map(([f, fr, en]) => (
            <li key={f}>
              <figure className="relative overflow-hidden rounded-xl bg-stone-200">
                <img src={`/provider/${f}.webp`} alt={language === 'en' ? en : fr} width="1536" height="1024" loading="lazy" className="w-full aspect-[3/2] object-cover" />
                <figcaption className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{L.ai}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="font-editorial text-2xl font-bold">{L.stepsT}</h2>
        <ol className="mt-5 grid sm:grid-cols-4 gap-4">
          {L.steps.map(([t, d], i) => {
            const Icon = ICONS[i];
            return (
              <li key={t} className="bg-white rounded-xl border border-stone-200 p-5">
                <Icon className="w-5 h-5 text-[#8A5A1E]" aria-hidden="true" />
                <p className="mt-3 font-semibold">{i + 1}. {t}</p>
                <p className="text-sm text-stone-600 mt-1">{d}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="font-editorial text-2xl font-bold">{L.offersT}</h2>
        <p className="text-sm text-stone-700 mt-2 max-w-2xl">{L.offersNote}</p>
        <div className="mt-5 grid sm:grid-cols-3 gap-4">
          {L.plans.map(([n, p, d]) => (
            <div key={n} className="bg-white rounded-xl border border-stone-200 p-5">
              <h3 className="font-semibold">{n}</h3>
              <p className="text-[#8A5A1E] font-bold mt-1">{p}</p>
              <p className="text-sm text-stone-600 mt-2">{d}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-stone-600 mt-3">{L.offersFoot}</p>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 pb-16">
        <div className="bg-[#14263C] text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div>
            <h2 className="font-editorial text-xl font-bold flex items-center gap-2"><Eye className="w-5 h-5" aria-hidden="true" />{L.helpT}</h2>
            <p className="text-sm text-white/85 mt-1">{L.help}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <a href={WA} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#14263C] font-semibold">
              <MessageCircle className="w-4 h-4" /> {L.wa}
            </a>
            <a href={signup} className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#C2410C] hover:bg-[#9A3412] font-semibold">{L.cta}</a>
          </div>
        </div>
      </section>
    </div>
  );
}
