import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-stone-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold text-stone-900">
              Conditions Générales d'Utilisation (CGU)
            </CardTitle>
            <p className="text-sm text-stone-500 mt-2">
              Dernière mise à jour : 7 décembre 2026
            </p>
          </CardHeader>
          <CardContent>
            <div className="legal-scroll h-[70vh] pr-4">
              <div className="space-y-6 text-stone-700">
                
                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">1. Objet</h2>
                  <p className="mb-2">
                    Les présentes Conditions Générales d'Utilisation (ci-après « CGU ») régissent l'utilisation de la plateforme EventCrafter (ci-après « la Plateforme »), accessible à l'adresse [URL du site].
                  </p>
                  <p>
                    La Plateforme met en relation des prestataires de services événementiels (ci-après « Vendeurs » ou « Prestataires ») avec des clients souhaitant organiser des événements (ci-après « Clients » ou « Utilisateurs »).
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">2. Acceptation des CGU</h2>
                  <p className="mb-2">
                    L'utilisation de la Plateforme implique l'acceptation pleine et entière des présentes CGU. En vous inscrivant ou en naviguant sur EventCrafter, vous acceptez d'être lié par ces conditions.
                  </p>
                  <p>
                    Si vous n'acceptez pas ces CGU, veuillez ne pas utiliser la Plateforme.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">3. Inscription et Comptes Utilisateurs</h2>
                  
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">3.1 Création de Compte</h3>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Vous devez créer un compte pour accéder aux fonctionnalités de la Plateforme</li>
                    <li>Les informations fournies doivent être exactes et à jour</li>
                    <li>Vous êtes responsable de la confidentialité de vos identifiants</li>
                    <li>Vous devez avoir au moins 18 ans pour créer un compte</li>
                  </ul>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">3.2 Vérification des Prestataires</h3>
                  <p className="mb-2">
                    Les Vendeurs doivent passer par un processus de vérification obligatoire avant de pouvoir proposer leurs services. Ce processus inclut :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Vérification de l'identité et des documents d'entreprise</li>
                    <li>Validation des qualifications professionnelles</li>
                    <li>Approbation par l'équipe administrative d'EventCrafter</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">4. Services Proposés</h2>
                  
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">4.1 Pour les Clients</h3>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Recherche et découverte de prestataires événementiels</li>
                    <li>Demande de devis et réservation de services</li>
                    <li>Gestion de budget et d'invités</li>
                    <li>Publication de demandes de services (Leads)</li>
                    <li>Système de messagerie sécurisé</li>
                  </ul>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">4.2 Pour les Prestataires</h3>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Création et gestion de profil professionnel</li>
                    <li>Publication de services</li>
                    <li>Accès aux demandes de clients (système de leads payants)</li>
                    <li>Gestion des réservations et contrats</li>
                    <li>Réception de paiements sécurisés via système d'escrow</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">5. Système de Paiement et Séquestre</h2>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.1 Paiement par étapes</h3>
                  <p className="mb-2">
                    Le client paie sur le compte séquestre EventCrafter, selon le délai avant l'événement :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li><strong>30 jours ou plus</strong> : 10 % à la réservation, 50 % à la signature du contrat, 40 % au plus tard 5 jours avant l'événement</li>
                    <li><strong>De 8 à 29 jours</strong> : 60 % à la signature du contrat, 40 % au plus tard 5 jours avant l'événement</li>
                    <li><strong>7 jours ou moins (express) et moins de 48 h</strong> : 100 % à la signature du contrat</li>
                  </ul>
                  <p className="mt-2">
                    Dans tous les cas, 100 % du prix est sur le séquestre avant le jour de l'événement. Des rappels sont envoyés à J-7 et J-5. Sans paiement du solde à J-3, le prestataire peut annuler la réservation et conserve les sommes déjà payées.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.2 Séquestre et libération des fonds</h3>
                  <p className="mb-2">
                    Les fonds restent bloqués sur le séquestre jusqu'à la prestation. Ils sont libérés au prestataire après au moins deux preuves : le code du jour J et la confirmation du client, ou l'absence de réclamation 72 heures après l'événement (article 8). Le versement final dépend de la grille d'évaluation (article 9). En cas de litige, les fonds restent bloqués jusqu'à la décision d'EventCrafter.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.3 Commissions de la Plateforme</h3>
                  <p className="">
                    EventCrafter prélève une commission sur la somme effectivement versée au Vendeur pour chaque transaction réalisée via la Plateforme. Le taux dépend du plan d'abonnement du Vendeur : 8 % (Basic), 6 % (Premium) ou 5 % (Gold). Le taux applicable est celui indiqué à l'article 5 du contrat signé. Aucune commission n'est retenue au Client lorsque le Vendeur est reconnu en faute. Les coordonnées des parties (téléphone, e-mail, liens) restent masquées dans la messagerie tant que 10 % du prix n'a pas été payé via la Plateforme.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.4 Avance au prestataire</h3>
                  <p className="mb-2">
                    Une avance permet au prestataire de faire ses achats (matières, location, transport) : 20 % du prix pour un nouveau prestataire, 30 % pour un prestataire vérifié ayant au moins 3 prestations réussies, 40 % pour une réservation express d'un prestataire vérifié. Elle est versée une fois le contrat signé et le paiement correspondant confirmé, puis déduite du versement final. Elle doit être remboursée si le prestataire annule ou perd un litige : son compte est alors suspendu jusqu'au remboursement, qui peut être prélevé sur son portefeuille et ses prochains versements.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.5 Échantillon</h3>
                  <p className="mb-2">
                    Le prestataire peut proposer un échantillon (dégustation, table témoin, essai) à un prix qu'il fixe. Les frais sont payés sur le séquestre, versés au prestataire une fois l'échantillon réalisé, puis déduits du prix si le client signe le contrat. Si le client arrête après l'échantillon, il perd ces frais mais les 10 % de réservation lui sont remboursés. Il n'y a pas d'échantillon pour les réservations express.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">5.6 Frais et paiements hors Plateforme</h3>
                  <p className="mb-2">
                    EventCrafter prend en charge les frais des opérateurs de paiement sur les paiements des clients. Le prestataire bénéficie d'un retrait gratuit par mois ; les retraits suivants entraînent des frais fixes, affichés avant la demande. Tout paiement effectué en dehors de la Plateforme n'est couvert ni par le séquestre ni par les garanties des présentes.
                  </p>

                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">6. Système de Leads et Abonnements Vendeurs</h2>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">6.1 Plans d'Abonnement</h3>
                  <ul className="list-disc ml-6 space-y-1">
                    <li><strong>Basic</strong> : gratuit, accès limité à 10 leads gratuits par mois, commission de 8 %</li>
                    <li><strong>Premium</strong> : 10 000 FCFA par mois, accès illimité aux leads et fonctionnalités avancées, commission de 6 %</li>
                    <li><strong>Gold</strong> : 25 000 FCFA par mois, tous les avantages Premium et priorité dans les résultats, commission de 5 %</li>
                  </ul>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">6.2 Déblocage de Leads</h3>
                  <p className="mb-2">
                    Les Vendeurs paient pour débloquer une demande de client : 1 000, 2 000 ou 4 000 FCFA selon la taille de la demande. Le déblocage donne accès à la messagerie de la Plateforme, pas aux coordonnées : téléphone et e-mail ne sont partagés qu'après le paiement de 10 % du prix via la Plateforme. Les crédits gratuits peuvent être utilisés pour débloquer sans payer.
                  </p>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">6.3 Politique de Remboursement des Leads</h3>
                  <p className="mb-2">
                    Un Vendeur peut demander un remboursement dans les cas suivants :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Coordonnées incorrectes ou non fonctionnelles</li>
                    <li>Client injoignable après 3 tentatives de contact documentées</li>
                    <li>Demande de service non conforme à la catégorie du prestataire</li>
                  </ul>
                  <p className="mt-2">
                    Les demandes de remboursement sont examinées par l'équipe administrative sous 48h.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">6.4 Badge vérifié et publicité</h3>
                  <p className="">
                    Le badge « Vérifié » est gratuit : il est accordé après contrôle de l'équipe EventCrafter et ne peut pas être acheté. Il est retiré après deux annulations par le prestataire. La mise en avant payée (10 000 FCFA par semaine) concerne uniquement la page d'accueil.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">7. Annulations, Remboursements et Litiges</h2>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.1 Annulation par le client</h3>
                  <p className="mb-2">
                    Celui qui annule supporte le coût. Part du prix conservée par le prestataire (la commission est à sa charge sur cette part) :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Dans les 48 heures suivant la réservation, avant le contrat : 0 %, tout est remboursé</li>
                    <li>Après 48 heures, avant le contrat : 10 %</li>
                    <li>Après le contrat : 30 % (30 jours ou plus avant l'événement), 50 % (de 29 à 8 jours), 70 % (de 7 jours à 72 heures), 90 % (de 72 heures à 24 heures), 100 % (moins de 24 heures)</li>
                    <li>Réservation express : 0 % avant le versement de l'avance ; 50 % après l'avance si l'annulation a lieu plus de 24 heures avant ; 100 % en deçà</li>
                  </ul>
                  <p className="mt-2">
                    Le reste est remboursé au client. La part conservée couvre toujours l'avance déjà versée.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.2 Annulation par le prestataire</h3>
                  <p className="mb-2">
                    Le client est remboursé à 100 % et le prestataire restitue l'avance. Aucune commission n'est retenue au client. Après deux annulations, le badge vérifié est retiré, et EventCrafter peut proposer un remplaçant au client.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.3 Client absent ou annulation sur place</h3>
                  <p className="mb-2">
                    Si le prestataire se présente à l'heure et au lieu convenus (check-in GPS), attend 30 minutes et ne parvient pas à joindre le client, il déclare « client absent » dans l'application avec une photo du lieu. Le client dispose de 24 heures pour contester avec des preuves. Sans contestation fondée, 100 % du prix, moins la commission, est versé au prestataire. Un client absent à plusieurs reprises paie 100 % dès la réservation.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.4 Force majeure</h3>
                  <p className="mb-2">
                    En cas de force majeure prouvée (décès, catastrophe), l'événement est reporté sans frais ; à défaut de report, le prestataire conserve uniquement l'avance et le reste est remboursé, sans commission.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.5 Litiges</h3>
                  <p className="mb-2">
                    Le client ou le prestataire peut ouvrir un litige (non-respect du contrat, qualité insuffisante, non-paiement, annulation abusive), avec photos et explication ; le versement est alors bloqué. EventCrafter agit comme médiateur et décide sous 5 jours ouvrés d'après le contrat, le code du jour J, les photos, le check-in et les messages échangés dans l'application, avec un constat de terrain si nécessaire. La partie fautive supporte la commission.
                  </p>
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">7.6 Sanctions</h3>
                  <p className="">
                    Un prestataire qui perd 3 litiges voit son compte suspendu automatiquement. Un prestataire qui doit rembourser une avance est suspendu jusqu'au remboursement. Une révision peut être demandée mais reste à la discrétion d'EventCrafter.
                  </p>

                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">8. Preuve de la Prestation</h2>
                  <p className="mb-2">
                    Le prestataire fait un check-in GPS à son arrivée, prend au moins 3 photos ou vidéos dans l'application (les images importées de la galerie ne sont pas acceptées), puis saisit le code à 6 chiffres remis au client une fois le service rendu. Pour une prestation de plusieurs jours, un code est demandé par jour ou par étape clé. Pour une livraison sans présence (gâteau, location de matériel), une photo à la livraison et le code donné par la personne qui réceptionne suffisent.
                  </p>
                  <p className="">
                    Si le client refuse de donner le code sans raison, le check-in et les photos suffisent et EventCrafter tranche. Une exception au minimum de 3 photos peut être accordée par EventCrafter pour les prestations sans lieu ni objet photographiable.
                  </p>

                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">9. Grille d'Évaluation</h2>
                  <p className="mb-2">
                    Le client évalue la prestation sur 10 points (ponctualité, personnel, quantités, qualité et conformité, matériel, durée, hygiène et sécurité, professionnalisme, communication, clôture) dans les 72 heures suivant l'événement ; sans grille remplie, le score est de 100 %. Toute note inférieure à la note maximale doit être justifiée par une explication et une preuve. Le prestataire peut contester sous 48 heures avec ses propres preuves.
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Score de 90 % ou plus : paiement intégral</li>
                    <li>De 60 % à 89 % : paiement proportionnel au score, le reste est remboursé au client</li>
                    <li>Moins de 60 % : litige examiné par EventCrafter</li>
                    <li>Sans confirmation ni litige 72 heures après l'événement, le solde est libéré automatiquement</li>
                  </ul>

                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">10. Responsabilités et Limitations</h2>
                  
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">10.1 Rôle d'EventCrafter</h3>
                  <p className="mb-2">
                    EventCrafter est un <strong>intermédiaire technique</strong> :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Nous ne sommes pas responsables de la qualité des services fournis par les Prestataires</li>
                    <li>Nous ne garantissons pas la disponibilité ou la fiabilité des Vendeurs</li>
                    <li>Les contrats sont conclus directement entre Clients et Prestataires</li>
                  </ul>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">10.2 Responsabilité des Utilisateurs</h3>
                  <p>
                    Chaque utilisateur est responsable de :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>L'exactitude des informations publiées</li>
                    <li>Le respect des engagements pris</li>
                    <li>La communication professionnelle et respectueuse</li>
                    <li>La conformité avec les lois locales</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">11. Propriété Intellectuelle</h2>
                  <p className="mb-2">
                    Tous les contenus de la Plateforme (logos, textes, graphiques, codes) sont protégés par les droits de propriété intellectuelle et appartiennent à EventCrafter ou à ses partenaires.
                  </p>
                  <p>
                    Les Vendeurs conservent les droits sur leurs photos et descriptions de services, mais accordent à EventCrafter une licence d'utilisation à des fins promotionnelles.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">12. Protection des Données</h2>
                  <p>
                    EventCrafter s'engage à protéger vos données personnelles conformément à notre <a href="/PrivacyPolicy" className="text-rose-600 hover:underline">Politique de Confidentialité</a>.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">13. Résiliation</h2>
                  
                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">13.1 Par l'Utilisateur</h3>
                  <p>
                    Vous pouvez supprimer votre compte à tout moment via les paramètres de votre profil.
                  </p>

                  <h3 className="text-lg font-semibold text-stone-800 mt-4 mb-2">13.2 Par EventCrafter</h3>
                  <p className="mb-2">
                    Nous nous réservons le droit de suspendre ou supprimer un compte en cas de :
                  </p>
                  <ul className="list-disc ml-6 space-y-1">
                    <li>Violation des CGU</li>
                    <li>Activité frauduleuse ou illégale</li>
                    <li>Comportement abusif ou nuisible</li>
                    <li>Non-paiement des abonnements</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">14. Modifications des CGU</h2>
                  <p>
                    EventCrafter se réserve le droit de modifier les présentes CGU à tout moment. Les modifications entreront en vigueur dès leur publication sur la Plateforme. Les utilisateurs seront informés par email des changements majeurs.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">15. Droit Applicable et Juridiction</h2>
                  <p className="mb-2">
                    Les présentes CGU sont régies par le droit camerounais.
                  </p>
                  <p>
                    Tout litige relatif à l'interprétation ou à l'exécution des présentes sera soumis aux tribunaux compétents de Douala, Cameroun, sauf disposition légale contraire.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-bold text-stone-900 mb-3">16. Contact</h2>
                  <p className="mb-2">
                    Pour toute question concernant ces CGU, contactez-nous :
                  </p>
                  <ul className="list-none space-y-1">
                    <li><strong>Email :</strong> support@eventcrafter.com</li>
                    <li><strong>Téléphone :</strong> +237 670 93 43 78 / +237 690 17 31 93</li>
                    <li><strong>Adresse :</strong> Yaoundé, Cameroun</li>
                  </ul>
                </section>

                <div className="mt-8 pt-6 border-t border-stone-200">
                  <p className="text-sm text-stone-500 text-center">
                    En utilisant EventCrafter, vous confirmez avoir lu, compris et accepté les présentes Conditions Générales d'Utilisation.
                  </p>
                </div>

              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}