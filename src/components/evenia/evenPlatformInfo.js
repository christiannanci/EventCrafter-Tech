// EVEN IA - connaissances "plateforme" : inscription prestataire, offre de lancement, plans.
// Source de reference : Guide d'accueil des prestataires EventCrafter + comportement reel du site.
// Un seul endroit a modifier quand les conditions changent.
import { vendorSignupUrl } from "@/config/recruitment";

export const CONTACT = {
  whatsappDisplay: "+237 670 93 43 78",
  whatsappUrl: "https://wa.me/237670934378",
  email: "info@eventcraftercm.com",
};

export const PLANS = { premium: "10 000 FCFA / mois", gold: "25 000 FCFA / mois", payment: "Orange Money ou MTN Mobile Money" };

export const signupPath = () => vendorSignupUrl();

const strip = (s) => (s || "").toString().toLowerCase().replace(/[’'`]/g, " ").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

// Reconnait une question de PRESTATAIRE (inscription, offre de lancement, plans) et non une recherche de prestataire.
const RE_OFFER = /offre.{0,12}(lancement|fondateur|premium|gold)|(lancement|fondateur)s?.{0,12}offre|prestataires? fondateurs?|(premium|gold) offert|offert.{0,12}(premium|gold)|120 (premiers|prestataires)|phase de test|programme.{0,10}(beta|bet a|120|fondateur)/;
const RE_BECOME = /(devenir|etre) (un |une )?(prestataire|vendeur|vendeuse|fournisseur|partenaire)|devenir vendeur/;
const RE_SIGNUP = /(inscri\w*|rejoindre|referenc\w*|enregistr\w*|adherer|creer (un |mon |son )?(compte|profil)).{0,50}(prestataire|vendeur|plateforme|eventcrafter|entreprise|societe|activite|service)|(prestataire|vendeur|entreprise|societe).{0,50}(inscri\w*|rejoindre|adherer|referenc\w*)|comment.{0,30}(vendre|proposer mes services|ajouter mon (entreprise|service|activite)|apparaitre sur|figurer sur|travailler avec (vous|eventcrafter))|je suis (un |une )?(prestataire|traiteur|photographe|decorateur|decoratrice|dj|videaste|fleuriste|wedding planner)/;
const RE_PLANS = /(abonnement|plan|forfait|tarif|prix).{0,40}(prestataire|vendeur)|(prestataire|vendeur).{0,40}(abonnement|plan|forfait|tarif)|(premium|gold|basic).{0,30}(difference|avantage|prix|combien|inclut)|combien.{0,25}(premium|gold|abonnement)/;

export function vendorInfoTopic(text) {
  const t = strip(text);
  if (!t) return null;
  if (RE_OFFER.test(t)) return "offer";
  if (RE_BECOME.test(t)) return "signup";
  // Recherche d'un prestataire par un client : jamais une question d'inscription
  if (/\b(je cherche|recherche|trouver|besoin d)\b/.test(t)) return null;
  if (RE_SIGNUP.test(t)) return "signup";
  if (RE_PLANS.test(t)) return "plans";
  return null;
}

const FR = {
  intro: "Bienvenue ! Voici comment devenir prestataire sur EventCrafter :",
  introVendor: "Vous êtes déjà inscrit comme prestataire. Voici le rappel du parcours et de l'offre de lancement :",
  stepsTitle: "Votre inscription en 5 étapes",
  steps: [
    "Cliquez sur « Devenir prestataire » en haut du site, puis sur « Créer mon compte prestataire ».",
    "Créez votre compte avec votre e-mail, votre numéro WhatsApp et un mot de passe (un code de confirmation peut vous être envoyé par e-mail).",
    "Choisissez « Prestataire », puis créez votre profil : nom de l'entreprise, téléphone et ville.",
    "Depuis votre espace prestataire, appuyez sur « Ajouter un service » (4 étapes) : famille et spécialité, prix ou « sur devis », villes desservies, description et photos de vos réalisations (nous recommandons 3 photos ou plus, claires et récentes).",
    "Notre équipe vérifie votre profil, active votre offre fondateur et vous contacte sur WhatsApp.",
  ],
  offerTitle: "Offre de lancement",
  offer: [
    "Les 120 premiers prestataires fondateurs reçoivent le plan Premium offert pendant 12 mois (valeur 120 000 FCFA).",
    "Les prestataires qui participent à la phase de test passent au plan Gold offert pendant 12 mois (valeur 300 000 FCFA).",
    "L'offre est activée par notre équipe après vérification de votre profil, dans la limite des places prévues.",
  ],
  plansTitle: "Nos plans",
  plans: [
    "Basic : gratuit. Page profil et réalisations ; accès aux clients limité (1 000 à 4 000 FCFA par client qui vous contacte, selon la taille de l'événement). Commission de 8 % sur les sommes versées.",
    `Premium : ${PLANS.premium}. Accès illimité aux clients. Commission de 6 %.`,
    `Gold : ${PLANS.gold}. Accès illimité aux clients et commission réduite à 5 %.`,
    `Badge « Vérifié » : gratuit pour tous les prestataires, après vérification de votre identité (il ne s'achète pas). Option publicité : 10 000 FCFA par semaine pour être mis en avant sur la page d'accueil. Paiement : ${PLANS.payment}.`,
  ],
  prepTitle: "À préparer",
  prep: "Nom de l'entreprise, catégorie de service, villes desservies, numéro WhatsApp et e-mail, 3 photos ou plus de vos réalisations.",
  help: `Vous préférez que nous créions votre profil pour vous ? Envoyez-nous ces éléments sur WhatsApp au ${CONTACT.whatsappDisplay} ou par e-mail à ${CONTACT.email}.`,
  signupBtn: "Devenir prestataire : créer mon compte",
  whatsappBtn: "Écrire à l'équipe sur WhatsApp",
  emailBtn: "Écrire par e-mail",
  whatsappMsg: "Bonjour EventCrafter, je suis prestataire et je souhaite m'inscrire / connaître l'offre de lancement.",
};

const EN = {
  intro: "Welcome! Here is how to become a vendor on EventCrafter:",
  introVendor: "You are already registered as a vendor. Here is a reminder of the process and the launch offer:",
  stepsTitle: "Your registration in 5 steps",
  steps: [
    "Click « Join as Vendor » at the top of the site: it opens account creation directly.",
    "Create your account with your e-mail, your WhatsApp number and a password (a confirmation code may be e-mailed to you).",
    "Choose « Vendor », then create your profile: business name, phone and city.",
    "From your dashboard, publish your first service: category, starting price, areas served, description and photos of your work (we recommend 3 or more clear, recent photos).",
    "Our team checks your profile, activates your founder offer and contacts you on WhatsApp.",
  ],
  offerTitle: "Launch offer",
  offer: [
    "The first 120 founding vendors get the Premium plan free for 12 months (value 120,000 FCFA).",
    "Vendors who take part in the test phase get the Gold plan free for 12 months (value 300,000 FCFA).",
    "The offer is activated by our team after your profile is checked, within the places available.",
  ],
  plansTitle: "Our plans",
  plans: [
    "Basic: free. Profile page and portfolio; limited access to clients (1,000 to 4,000 FCFA per client who contacts you, depending on event size). 8% commission on amounts paid out.",
    "Premium: 10,000 FCFA / month. Unlimited access to clients. 6% commission.",
    "Gold: 25,000 FCFA / month. Unlimited access to clients and a reduced 5% commission.",
    "« Verified » badge: free for every vendor after an identity check (it cannot be bought). Advertising option: 10,000 FCFA per week for a home page spot. Payment: Orange Money or MTN Mobile Money.",
  ],
  prepTitle: "To prepare",
  prep: "Business name, service category, areas served, WhatsApp number and e-mail, 3 or more photos of your work.",
  help: `Prefer that we create your profile for you? Send these items on WhatsApp at ${CONTACT.whatsappDisplay} or by e-mail at ${CONTACT.email}.`,
  signupBtn: "Join as Vendor: create my account",
  whatsappBtn: "Message the team on WhatsApp",
  emailBtn: "Send an e-mail",
  whatsappMsg: "Hello EventCrafter, I am a vendor and would like to sign up / learn about the launch offer.",
};

export const vendorInfo = (lang) => (lang === "en" ? EN : FR);

// Version texte (markdown leger) pour le chat prestataire d'EVEN IA.
export function vendorInfoText(topic, lang = "fr", { alreadyVendor = false } = {}) {
  const c = vendorInfo(lang);
  const list = (a) => a.map((x) => "• " + x).join("\n");
  const parts = [alreadyVendor ? c.introVendor : c.intro];
  if (topic === "plans") parts.length = 0;
  if (topic === "signup" || topic === "offer") {
    if (!alreadyVendor) parts.push(`**${c.stepsTitle}**\n` + c.steps.map((x, i) => `${i + 1}. ${x}`).join("\n"));
    parts.push(`**${c.offerTitle}**\n` + list(c.offer));
  }
  if (topic === "plans" || topic === "offer") parts.push(`**${c.plansTitle}**\n` + list(c.plans));
  if (topic !== "plans" && !alreadyVendor) parts.push(`**${c.prepTitle}** : ${c.prep}`);
  parts.push(c.help);
  return parts.join("\n\n");
}
