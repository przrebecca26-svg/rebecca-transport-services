// CONDITIONS COMMERCIALES DES GRILLES (3 déc. 2026) — textes tirés des décisions VALIDÉES par Rebecca
// (claude/reference-commerciale-officielle.md, cahier des charges § 7 et § 8). Aucun prix nouveau : les montants
// viennent du site (TARIFS, réglages admin, catalogue). Ce qui attend encore sa validation est signalé comme tel.
// Une section = { titre, lignes: [{ libelle, valeur }], notes: [] }

import { estimationEilat } from "./etudePrix.js";

const s = (titre, lignes = [], notes = []) => ({ titre, lignes, notes });
const l = (libelle, valeur) => ({ libelle, valeur });

export const CONDITIONS_ACTIVITE = {
  nails: [
    s("Déposes", [
      l("Pose réalisée par Rebecca (Nails Prestige)", "dépose offerte"),
      l("Pose réalisée ailleurs", "dépose au tarif ci-dessus (Gel-X / gel, ou acrylique / gel de construction)"),
    ]),
    s("Bon à savoir", [], [
      "Les prix comprennent la préparation de l'ongle. Nail art, réparation et rajout se comptent par ongle.",
      "Semi-permanent enfant : à partir de 12 ans.",
    ]),
  ],
  hair: [
    s("Acompte", [
      l("Prestations mariée (jour J et essai)", "40 % à la réservation"),
      l("Autres prestations", "selon les conditions de réservation ci-dessous"),
    ], ["L'essai coiffure mariée est facultatif."]),
    s("Bon à savoir", [], ["Coupe enfant : moins de 12 ans. Les prix « cheveux longs » s'appliquent aux longueurs sous les épaules."]),
  ],
  slim: [
    s("Déroulé", [], [
      "Le bilan personnalisé est facultatif : il permet de choisir la technique et le nombre de séances adaptés.",
      "Les forfaits et cures se règlent selon les conditions de réservation ; les séances d'une cure sont nominatives.",
    ]),
  ],
  regenx: [
    s("Comment ça se passe", [
      l("Diagnostic", "obligatoire, au tarif ci-dessus"),
      l("Protocoles cheveux, barbe, sourcils", "tarif communiqué après le diagnostic"),
    ], [
      "Le diagnostic permet de vérifier si le protocole est réalisable pour vous. Le tarif du protocole vous est communiqué individuellement après ce diagnostic, seulement si vous pouvez en bénéficier.",
      "Les tarifs des protocoles ne sont jamais publiés.",
    ]),
  ],
  epoxy: [
    s("Commande et fabrication", [], [
      "Pièces faites main, sur commande : couleurs, prénom ou message au choix (personnalisation confirmée avant fabrication).",
      "La fabrication commence après validation du modèle et règlement de l'acompte.",
      "Chaque pièce est unique : de légères variations de couleur et de motif font partie de son charme.",
    ]),
    s("Retrait et livraison", [], [
      "Retrait à Netanya, ou livraison au tarif de la grille Livraison (selon la distance).",
    ]),
  ],
  digital: [
    s("Maintenance", [
      l("Engagement", "aucun : abonnement mensuel"),
      l("Arrêt", "quand vous voulez, sans frais, effectif à la fin du mois payé"),
      l("Changement de formule", "possible"),
    ], [
      "L'arrêt de la maintenance ne ferme pas votre site.",
      "Hébergement, nom de domaine et services externes sont facturés à part.",
    ]),
    s("Déroulé d'un projet", [], [
      "Consultation initiale offerte, puis étude et cahier des charges si besoin.",
      "Devis détaillé avant tout démarrage ; règlement en plusieurs étapes selon le devis.",
    ]),
  ],
};

// Coursier, livraison, transport : explications à donner devant un client (montants passés par le site)
// Eilat : estimation calculée avec les réglages actuels (repère Netanya → Eilat, 360 km, 4 h)
function eilatTexte(t) {
  const e = estimationEilat({ km: 360, minutes: 240 }, t || undefined);
  const f = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return e ? `dédiée ≈ ${f(e.dediee.prix)} à ${f(e.dediee.prixMax)} ₪ · Économique ≈ ${e.economique.parEnvoi} à ${e.economique.parEnvoiMax} ₪ par envoi` : "sur estimation";
}
export function conditionsCoursier(t) {
  const shek = (n) => `${Math.round(Number(n) || 0).toLocaleString("fr-FR").replace(/ /g, " ")} ₪`;
  const ram = (t.ramassage && t.ramassage.grille2026) || null;
  const out = [];
  out.push(s("Comment le prix est calculé", [], [
    "Ville de la grille (Hadera, Herzliya / Ra'anana, Tel-Aviv, aéroport, Haïfa, Jérusalem) : prix fixe de la ville, prioritaire sur le prix selon la distance.",
    "Ailleurs : prix selon la distance du trajet.",
    t.netanyaPlafond ? `Course dans Netanya : prix selon la distance, jamais plus de ${shek(t.netanyaPlafond.prix)} (jusqu'à ${t.netanyaPlafond.kmMax} km).` : "",
    "Aller-retour : chaque trajet est calculé (prix « par trajet en aller-retour » pour une ville de la grille).",
    "Transport facturé par véhicule : pas de supplément par passager ; bagages compris.",
  ].filter(Boolean)));
  if (ram) {
    out.push(s("Ramassage scolaire (prix par jour, dans Netanya)", [
      l("Occasionnel : 1 trajet", shek(ram.reference)),
      l("Occasionnel : aller-retour", shek(ram.occasionnelAllerRetour)),
      l("Régulier (semaine ou mois), 1 enfant : 1 trajet", shek(ram.unEnfant.trajet)),
      l("Régulier, 1 enfant : aller-retour", shek(ram.unEnfant.allerRetour)),
      l("Régulier, 2 enfants de la même famille : 1 trajet", `${shek(ram.plusieurs.trajet)} pour les deux`),
      l("Régulier, 2 enfants de la même famille : aller-retour", `${shek(ram.plusieurs.allerRetour)} pour les deux`),
    ], [
      "3e et 4e enfant de la même famille : petit supplément par enfant et par trajet, indiqué sur le devis.",
      "Hors Netanya : prix selon la distance. Pas de ramassage pendant Chabbat, les fêtes et les vacances scolaires prévues au calendrier.",
    ]));
  }
  out.push(s("Livraison longue distance (au-delà de 50 km) : trois formules", [
    l("Express", "livraison dédiée, au plus vite"),
    l("Standard", "trajet optimisé, quand un retour est déjà confirmé"),
    l("Économique", "tournée groupée par secteur, à la prochaine tournée confirmée"),
    l("Repères Ashdod (Express / Standard / Économique)", "300 / 220 / 65 ₪"),
    l("Repères Haïfa", "275 / 205 / 65 ₪"),
    l("Repères Jérusalem", "400 / 295 / 85 ₪"),
    l("Repères Beer Sheva", "610 / 450 / 90 ₪"),
    l("Eilat (estimation indicative, devis définitif par Rebecca)", eilatTexte(t)),
  ], [
    "Le montant exact est calculé pour chaque destination et toujours annoncé avant la confirmation.",
    "Économique : le colis part avec la prochaine tournée confirmée vers son secteur ; la date est donnée dès que la tournée est confirmée. Vous pouvez passer en Express à tout moment.",
    "Eilat : calcul à part (distance réelle, voyage aller et retour, temps de route et frais du voyage). Livraison dédiée ou Économique groupée : la cliente voit une estimation indicative et envoie sa demande ; Rebecca confirme le devis définitif. L'Économique part quand la tournée vers Eilat est complète.",
  ]));
  out.push(s("Suppléments : précisions", [], [
    "Urgence : transport +5 ₪, ou +10 ₪ si le départ est dans l'heure ; livraison urgente +10 ₪.",
    "Nuit : le pourcentage s'applique au trajet concerné.",
    "Attente : temps de tolérance offert, puis le tarif de l'attente à la minute.",
    "Arrêts supplémentaires, péages et stationnement annoncés avant la confirmation : aucun supplément surprise.",
  ]));
  out.push(s("Réservation et paiement", [], [
    "Le prix affiché est confirmé par Rebecca avant la course.",
    "Paiement : espèces, carte, Bit, Revolut, virement ou PayPal.",
    "Aucun service pendant Chabbat et les fêtes (fermeture 2 h avant, reprise 1 h après).",
  ]));
  return out;
}

// Restaurants : conditions du contrat (validées le 27 nov., le 2 et le 3 déc.)
export function conditionsRestaurants({ minHeures = 2, palier = null } = {}) {
  const pv = palier || { aPartirDe: 10, jusqua3: 20, de3a6: 30 };
  return [
    s("Formule B : précisions", [], [
      `Créneau réservé d'au moins ${minHeures} h. Les livraisons du créneau comptent dans le minimum garanti : seule la différence est facturée.`,
      `Palier volume : à partir de la ${pv.aPartirDe}e livraison du même créneau, le même jour, ${pv.jusqua3} ₪ jusqu'à 3 km et ${pv.de3a6} ₪ de 3 à 6 km (livraisons regroupables), jamais plus cher que la grille.`,
    ]),
    s("Livraisons : règles", [], [
      "Commande en plus dans la même tournée : même restaurant, prête à 10 minutes près ; la livraison la plus chère compte comme principale.",
      "Attente au restaurant : 10 minutes de tolérance, puis 5 ₪ par tranche de 5 minutes.",
      "Relevé des livraisons et paiement chaque dimanche.",
    ]),
    s("Abonnement vitrine et menu en ligne", [
      l("Engagement", "aucun"),
      l("Paiement", "le 1er du mois (1er mois au prorata)"),
      l("Arrêt", "préavis de 7 jours, effectif à la fin de la période payée"),
      l("Mises à jour", "30 minutes de modifications par mois comprises (non cumulables)"),
      l("Retard de paiement", "rappel J-3, échéance J, relance J+5, suspension J+7"),
    ], ["Pas de commission sur les ventes. Les livraisons sont facturées à part, selon les formules A et B."]),
    s("Création, arrêt et retour", [], [
      "Offre de lancement : rang dans les 10 places selon la date de signature du contrat contresigné.",
      "Frais de création (à partir du 11e restaurant) : remboursés si la vitrine n'est pas livrée dans les 30 jours suivant la réception de tous les éléments, ou en cas d'annulation dans les 7 jours sans travail commencé ; acquis dès la publication de la vitrine, ou si aucun élément n'est envoyé en 60 jours malgré 2 relances (reprise possible sans repayer dans les 3 mois).",
      "Après un arrêt : vitrine hors ligne mais conservée 3 mois. Retour dans les 3 mois : remise en ligne sans frais de création, au tarif mensuel en vigueur. Après 3 mois, ou pour une refonte complète : nouvelle création.",
      "Les contrats déjà signés gardent leurs conditions.",
    ]),
  ];
}

// Professionnels : contenu de chaque formule (descriptions du site)
export function conditionsPros(g) {
  return [
    s("Ce que comprend chaque formule", [
      l("Référencement", "fiche dans l'annuaire, publiée après validation ; n° d'osek facultatif"),
      l("Vitrine", "page professionnelle personnalisée : présentation, photos, prestations et tarifs, boutons WhatsApp, téléphone, Instagram, prise de rendez-vous"),
      l("Business", "la Vitrine + un espace de gestion sur téléphone (prix, photos, prestations modifiables soi-même) + modules au choix"),
      l("Pack Pro", `la Vitrine + ${(g && g.packPro && g.packPro.contenu) || "agenda, fichier clients, rappels et statistiques"}`),
    ], [
      `Engagement ${(g && g.engagementMois) || 6} mois pour les formules payantes, une petite modification par mois incluse.`,
      "N° d'osek facultatif, pour toutes les formules ; demandé seulement pour le badge « Partenaire vérifié ».",
      "Le partenaire réalise lui-même ses prestations (prestataire indépendant) ; Rebecca Services n'encaisse pas ses ventes.",
      "Factures : à relier au logiciel agréé du professionnel.",
    ]),
  ];
}
