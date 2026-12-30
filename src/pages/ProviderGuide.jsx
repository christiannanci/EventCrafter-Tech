import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, AlertCircle, CheckSquare, Square } from 'lucide-react';
import { useLanguage } from '@/components/LanguageContext';
import useProviderCta from '@/hooks/useProviderCta';

const WA = 'https://wa.me/237670934378';

const TXT = {
  fr: {
    h1: 'Devenez prestataire sur EventCrafter en 10 minutes',
    key: 'Un compte créé ne suffit pas : pour apparaître dans les recherches, publiez au moins un service.',
    prep: 'Prévoyez environ 10 minutes, votre téléphone, votre logo et quelques photos récentes de vos réalisations.',
    stepsT: 'Les 12 étapes',
    steps: [
      ['Accéder à la plateforme', 'Ouvrez votre navigateur et allez sur www.eventcraftercm.com.'],
      ['Créer votre compte prestataire', 'Appuyez sur « Devenir prestataire » puis renseignez votre nom, votre numéro, votre email et un mot de passe. Notez-le dans un endroit sûr.'],
      ['Confirmer votre inscription', 'Si vous recevez un code ou un email de confirmation, validez-le. Pensez à vérifier vos courriers indésirables.'],
      ['Compléter votre profil professionnel', 'Nom commercial, ville et courte description : ce que vous faites, depuis quand, où.'],
      ['Ajouter votre logo et votre couverture', 'Un logo et une photo de couverture qui représente bien votre travail.'],
      ['Ajouter un service', 'Depuis votre espace prestataire, appuyez sur « Ajouter un service ».'],
      ['Choisir la famille et la spécialité', 'Choisissez la famille correspondant à votre métier, puis la spécialité exacte. Un service par activité.'],
      ['Décrire, tarifer, poser vos conditions', 'Description, prix de départ ou fourchette en FCFA, acompte, zones desservies, délais.'],
      ['Ajouter les photos de vos réalisations', 'Des photos claires et récentes de votre travail, sans logo d’un autre prestataire. Trois photos sont recommandées.'],
      ['Publier votre service', 'Vérifiez l’aperçu puis appuyez sur « Publier ». Un brouillon n’est pas visible des clients.'],
      ['Vérifier que votre service est visible', 'Cherchez votre service sur le site. S’il apparaît, les clients peuvent vous trouver.'],
      ['Obtenir de l’assistance', 'Une difficulté ? Écrivez-nous sur WhatsApp au +237 670 93 43 78 ou à info@eventcraftercm.com.'],
    ],
    checkT: 'Mon profil prestataire est-il complet ?',
    check: ['Mon compte est créé et confirmé', 'Le nom de mon entreprise, ma ville et ma description sont renseignés', 'Mon logo et ma photo de couverture sont ajoutés', 'J’ai créé au moins un service', 'J’ai choisi la bonne famille et la bonne spécialité', 'Ma description, mon prix et mes conditions sont indiqués', 'J’ai ajouté des photos de mes réalisations', 'Mon service est publié', 'J’ai vérifié que mon service apparaît sur le site'],
    offer: 'Offre de lancement : les 120 premiers prestataires fondateurs éligibles bénéficient du plan Premium offert pendant 12 mois (valeur nominale 120 000 FCFA). Conditions d’éligibilité précisées à l’inscription.',
    video: 'Vidéo : créer son compte prestataire (1 min 16 s).',
    cta: 'Devenir prestataire',
    help: 'Besoin d’aide ? WhatsApp',
    page: 'Voir la page Devenir prestataire',
    pdf: 'Télécharger le guide (PDF)',
  },
  en: {
    h1: 'Become an EventCrafter provider in 10 minutes',
    key: 'Creating an account is not enough: to appear in search results, publish at least one service.',
    prep: 'Allow about 10 minutes, your phone, your logo and a few recent photos of your work.',
    stepsT: 'The 12 steps',
    steps: [
      ['Open the platform', 'Open your browser and go to www.eventcraftercm.com.'],
      ['Create your provider account', 'Tap “Become a provider”, then enter your name, number, email and a password. Keep it somewhere safe.'],
      ['Confirm your sign-up', 'If you receive a code or confirmation email, confirm it. Check your spam folder.'],
      ['Complete your business profile', 'Trading name, city and a short description: what you do, since when, where.'],
      ['Add your logo and cover', 'A logo and a cover photo that represents your work well.'],
      ['Add a service', 'From your provider area, tap “Add a service”.'],
      ['Choose the family and specialty', 'Pick the family matching your trade, then the exact specialty. One service per activity.'],
      ['Describe, price, set your terms', 'Description, starting price or range in FCFA, deposit, areas served, lead times.'],
      ['Add photos of your work', 'Clear, recent photos of your work, without another provider’s logo. Three photos are recommended.'],
      ['Publish your service', 'Check the preview, then tap “Publish”. A draft is not visible to clients.'],
      ['Check your service is visible', 'Search for your service on the site. If it appears, clients can find you.'],
      ['Get help', 'Stuck? Message us on WhatsApp at +237 670 93 43 78 or at info@eventcraftercm.com.'],
    ],
    checkT: 'Is my provider profile complete?',
    check: ['My account is created and confirmed', 'My business name, city and description are filled in', 'My logo and cover photo are added', 'I created at least one service', 'I chose the right family and specialty', 'My description, price and terms are filled in', 'I added photos of my work', 'My service is published', 'I checked that my service appears on the site'],
    offer: 'Launch offer: the first 120 eligible founding providers get the Premium plan free for 12 months (nominal value 120,000 FCFA). Eligibility conditions are shown at sign-up.',
    video: 'Video: creating your provider account (1 min 16 s).',
    cta: 'Become a provider',
    help: 'Need help? WhatsApp',
    page: 'See the Become a provider page',
    pdf: 'Download the guide (PDF, French)',
  },
};

export default function ProviderGuide() {
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width: 768px)'); const f = () => setWide(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const { language } = useLanguage();
  const L = TXT[language === 'en' ? 'en' : 'fr'];
  const signup = useProviderCta();
  const [done, setDone] = useState({});

  return (
    <div className="bg-[#F8F4EB] text-[#14263C]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <h1 className="font-editorial text-3xl sm:text-4xl font-bold leading-tight">{L.h1}</h1>
        <div role="note" className="mt-6 flex gap-3 rounded-xl border-l-4 border-[#C2410C] bg-white p-4">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#C2410C]" aria-hidden="true" />
          <p className="font-semibold">{L.key}</p>
        </div>
        <p className="mt-4 text-stone-700">{L.prep}</p>
        <figure className="mt-6">
          {/* Drive : versions Mobile (9:16) et Web (16:9) ; on sert celle qui correspond a l'ecran. */}
          <video key={wide ? 'web' : 'mobile'} controls preload="none" playsInline className={`w-full mx-auto rounded-xl bg-black ${wide ? 'max-w-3xl aspect-video' : 'max-w-sm aspect-[9/16]'}`} aria-label={L.video}
            src={`/videos/${language === 'en' ? (wide ? 'provider-registration-guide-web-en' : 'provider-registration-guide-en') : (wide ? 'guide-inscription-prestataire-web-fr' : 'guide-inscription-prestataire-fr')}.mp4`} />
          <figcaption className="mt-2 text-sm text-stone-600 text-center">{L.video}</figcaption>
        </figure>

        <h2 className="font-editorial text-2xl font-bold mt-10">{L.stepsT}</h2>
        <ol className="mt-4 space-y-3">
          {L.steps.map(([t, d], i) => (
            <li key={t} className="flex gap-4 bg-white rounded-xl border border-stone-200 p-4">
              <span className="shrink-0 w-9 h-9 rounded-full bg-[#14263C] text-white flex items-center justify-center font-bold" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{t}</h3>
                <p className="text-sm text-stone-600 mt-1">{d}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="font-editorial text-2xl font-bold mt-10">{L.checkT}</h2>
        <ul className="mt-4 space-y-1">
          {L.check.map((c, i) => (
            <li key={c}>
              <button type="button" onClick={() => setDone((d) => ({ ...d, [i]: !d[i] }))} aria-pressed={!!done[i]}
                className="w-full min-h-[44px] flex items-center gap-3 text-left px-2 rounded-lg hover:bg-white">
                {done[i] ? <CheckSquare className="w-5 h-5 shrink-0 text-[#C2410C]" aria-hidden="true" /> : <Square className="w-5 h-5 shrink-0 text-stone-500" aria-hidden="true" />}
                <span className={done[i] ? 'line-through text-stone-500' : ''}>{c}</span>
              </button>
            </li>
          ))}
        </ul>

        <p className="mt-8 rounded-xl bg-[#14263C] text-white p-4 text-sm">{L.offer}</p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <a href={signup} className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-full bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold">{L.cta}</a>
          <a href="/guide-prestataire-eventcrafter.pdf" download className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-full border border-[#14263C] font-semibold hover:bg-white">{L.pdf}</a>
          <a href={WA} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full border border-[#14263C] font-semibold hover:bg-white">
            <MessageCircle className="w-4 h-4" /> {L.help}
          </a>
          <Link to="/devenir-prestataire" className="inline-flex items-center justify-center min-h-[44px] px-4 underline text-[#8A5A1E]">{L.page}</Link>
        </div>
      </div>
    </div>
  );
}
