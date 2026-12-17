import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Share, PlusSquare, CheckCircle2, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/components/LanguageContext';

const TXT = {
  fr: {
    title: "Installer EventCrafter",
    sub: "Ajoutez l'application à votre écran d'accueil : elle s'ouvre en plein écran, comme une application du téléphone, sans passer par un magasin.",
    install: "Installer l'application", done: "L'application est déjà installée sur cet appareil.",
    ios: "Sur iPhone / iPad (Safari)", iosSteps: ["Touchez le bouton Partager", "Choisissez « Sur l'écran d'accueil »", "Touchez « Ajouter »"],
    iosHint: "Ouvrez cette page dans Safari : les autres navigateurs iOS ne proposent pas toujours l'installation.",
    android: "Sur Android (Chrome)", androidSteps: ["Touchez le menu ⋮ en haut à droite", "Choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil »", "Confirmez"],
    desktop: "Sur ordinateur (Chrome, Edge)", desktopSteps: ["Cliquez sur l'icône d'installation à droite de la barre d'adresse", "Confirmez"],
    home: "Retour à l'accueil",
  },
  en: {
    title: "Install EventCrafter",
    sub: "Add the app to your home screen: it opens full screen like a phone app, with no app store needed.",
    install: "Install the app", done: "The app is already installed on this device.",
    ios: "On iPhone / iPad (Safari)", iosSteps: ["Tap the Share button", "Choose “Add to Home Screen”", "Tap “Add”"],
    iosHint: "Open this page in Safari: other iOS browsers do not always offer installation.",
    android: "On Android (Chrome)", androidSteps: ["Tap the ⋮ menu at the top right", "Choose “Install app” or “Add to Home screen”", "Confirm"],
    desktop: "On a computer (Chrome, Edge)", desktopSteps: ["Click the install icon at the right of the address bar", "Confirm"],
    home: "Back to home",
  },
};

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

const Steps = ({ title, steps, icon: Icon, hint }) => (
  <div className="bg-white border border-stone-200 rounded-xl p-4">
    <h2 className="font-semibold text-stone-800 flex items-center gap-2 mb-2"><Icon className="w-4 h-4 text-[#FF6B35]" />{title}</h2>
    <ol className="list-decimal pl-5 space-y-1 text-sm text-stone-600">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
    {hint && <p className="text-xs text-stone-500 mt-2">{hint}</p>}
  </div>
);

export default function Install() {
  const lang = useLanguage()?.language === 'en' ? 'en' : 'fr';
  const t = TXT[lang];
  const [prompt, setPrompt] = useState(() => window.__installPrompt || null);
  const [installed, setInstalled] = useState(isStandalone());
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); window.__installPrompt = e; setPrompt(e); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    window.__installPrompt = null;
    setPrompt(null);
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10 space-y-5">
      <div className="text-center">
        <img src="/logo192.png" alt="EventCrafter" className="w-20 h-20 rounded-2xl mx-auto mb-3 shadow" />
        <h1 className="text-2xl font-bold text-stone-900">{t.title}</h1>
        <p className="text-sm text-stone-600 mt-2">{t.sub}</p>
      </div>

      {installed ? (
        <p className="flex items-center justify-center gap-2 text-green-700 text-sm font-medium"><CheckCircle2 className="w-4 h-4" />{t.done}</p>
      ) : prompt && (
        <Button onClick={install} className="w-full bg-[#FF6B35] hover:bg-[#e85a28] text-white h-12 text-base">
          <Download className="w-5 h-5 mr-2" />{t.install}
        </Button>
      )}

      {!installed && (isIos
        ? <Steps title={t.ios} steps={t.iosSteps} icon={Share} hint={t.iosHint} />
        : !prompt && (
          <>
            <Steps title={t.android} steps={t.androidSteps} icon={Smartphone} />
            <Steps title={t.desktop} steps={t.desktopSteps} icon={PlusSquare} />
          </>
        ))}

      <p className="text-center"><Link to="/" className="text-sm text-[#FF6B35] underline">{t.home}</Link></p>
    </div>
  );
}
