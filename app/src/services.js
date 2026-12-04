// LES 8 SERVICES - Rebecca Services
// Chaque service a SON formulaire : les champs ci-dessous sont propres a chaque prestation.
// Les prix ne sont jamais ecrits ici : tout vient de pricing/config.js (base tarifaire unique).
// Chaque service est rattache a un ESPACE (activite) pour l'affichage seulement.
// Le vrai controle d'acces (Transport prive ferme par defaut) sera fait par les regles Firebase v7.

import { TARIFS } from "./pricing/config.js";
// 26 nov. 2026 (tests automatiques) : le « dès … ₪ » des cartes suit la grille (livraison affichait 30 ₪ au lieu de 25 ₪)
const prixDepart = (liste, defaut) => (Array.isArray(liste) && liste.length ? Math.min(...liste.map((x) => Number(x.prix)).filter((n) => n > 0)) : defaut);
import { validerPassager } from "./profil.js";
import { detecterZone } from "./pricing/engine.js";
import { localVersUtc } from "./pricing/calendrier.js";
import { lignesPartage } from "./pricing/partage.js";

export const AEROPORT = { label: "Aéroport Ben Gourion (TLV)", lat: 32.0055, lon: 34.8854 };
export const DEPART_ACTIVITE = { label: "Netanya", lat: 32.3215, lon: 34.8532 };

const ouiNon = [
  { v: "non", l: "Non" },
  { v: "oui", l: "Oui" },
];

/* ---------- Espaces (activites) qui ont des formulaires de service ---------- */
// Services beaute et Boutique Epoxy viendront avec leurs propres catalogues (lots suivants).
// visibleParDefaut : false = espace invisible pour tous, sauf les clients que Rebecca autorise un par un.

export const ACTIVITES = {
  digital: {
    id: "digital",
    titre: "Digital & Applications",
    texte: "Création de sites web et d'applications professionnelles.",
    visibleParDefaut: true,
    ordre: 8,
    logo: "/brand/logo-digital-applications.png",
  },
  hair: {
    id: "hair",
    titre: "Prestige Hair",
    texte: "Coiffure, coupe, couleur, brushing et coiffures de soirée ou mariée.",
    visibleParDefaut: true,
    ordre: 7,
    logo: "/brand/logo-prestige-hair.png",
  },
  slim: {
    id: "slim",
    titre: "Prestige Slim & Lift",
    texte: "Soins minceur et raffermissement : radiofréquence, cavitation, anti-cellulite.",
    visibleParDefaut: true,
    ordre: 6,
    logo: "/brand/logo-prestige-slim-lift.png",
  },
  epoxy: {
    id: "epoxy",
    titre: "Boutique Epoxy",
    texte: "Créations personnalisées en résine : décoration, rangement, Chabbat et fêtes, lampes, bougies…",
    visibleParDefaut: true,
    ordre: 5,
    logo: "/brand/logo-epoxy.png",
  },
  regenx: {
    id: "regenx",
    titre: "RegenX",
    texte: "Reconstruction du cheveu et du poil (sourcils, barbe, cheveux). Diagnostic obligatoire.",
    visibleParDefaut: true,
    ordre: 3,
    logo: "/brand/logo-regenx.png",
  },
  nails: {
    id: "nails",
    titre: "Nails Prestige",
    texte: "Onglerie : semi-permanent, extensions, nail art et soins des mains.",
    visibleParDefaut: true,
    ordre: 2,
    logo: "/brand/logo-nails-prestige.png",
  },
  coursier: {
    id: "coursier",
    titre: "Services coursier",
    texte: "Livraison de colis, clés, documents et enveloppes, courses et achats, petits déménagements.",
    visibleParDefaut: true,
    ordre: 1,
  },
  transport: {
    id: "transport",
    titre: "Transport privé",
    texte: "Trajets, aéroport, Hatan & Kala, ramassage scolaire et mise à disposition.",
    visibleParDefaut: false,
    ordre: 4,
  },
};

/* ---------- Description des services (page d'accueil) ---------- */

export const SERVICES = [
  { id: "transport", activite: "transport", titre: "Transport privé", icone: "🚗", texte: "Un trajet d'une adresse à une autre, aller simple ou aller-retour.", prix: "dès 30 ₪" },
  { id: "aeroport", activite: "transport", titre: "Aéroport Ben Gourion", icone: "✈️", texte: "Départ vers l'aéroport ou arrivée et transfert à votre adresse.", prix: "dès 250 ₪" },
  { id: "livraison", activite: "coursier", titre: "Livraison", icone: "📦", texte: "Colis, clés, documents, enveloppes, achats, petits objets.", get prix() { return `dès ${prixDepart(TARIFS.livraison && TARIFS.livraison.paliers, 30)} ₪`; } },
  { id: "courses", activite: "coursier", titre: "Courses et achats", icone: "🛍️", texte: "Je récupère vos achats ou je fais les courses pour vous.", get prix() { return `dès ${prixDepart(TARIFS.courses && TARIFS.courses.achatsDejaPayes, 25)} ₪`; } },
  { id: "hatan_kala", activite: "transport", titre: "Hatan & Kala", icone: "💍", texte: "Transport des mariés, décoration du véhicule possible.", prix: "dès 220 ₪" },
  { id: "demenagement", activite: "coursier", titre: "Petit déménagement", icone: "📚", texte: "Valises, cartons, petits objets.", prix: "dès 130 ₪" },
  { id: "ramassage", activite: "transport", titre: "Ramassage scolaire", icone: "🎒", texte: "Je vais chercher vos enfants à l'école ou je les y emmène : un jour, à la semaine ou au mois. Trajet partageable avec d'autres familles.", prix: "dès 25 ₪ / trajet" }, // 4 déc. 2026 (Rebecca) : le prix le plus bas (trajet régulier, 1 enfant)
  { id: "attente", activite: "transport", titre: "Mise à disposition", icone: "⏱️", texte: "Attente, accompagnement, événements : à l'heure.", get prix() { return `${TARIFS.attente.tarifHeure} ₪ / heure`; } },
];

// Espace d'un service ("coursier" ou "transport")
export const activiteDe = (service) => {
  const s = SERVICES.find((x) => x.id === service);
  return s ? s.activite : null;
};

// Services d'un espace, dans l'ordre d'affichage
export const servicesDe = (activite) => SERVICES.filter((s) => s.activite === activite);

// Espaces a montrer a ce visiteur. acces = { transport: true } quand Rebecca a autorise ce client.
// (Affichage seulement : les regles Firebase v7 refuseront aussi une demande non autorisee.)
export function activitesVisibles(acces = {}) {
  return Object.values(ACTIVITES)
    .filter((a) => a.visibleParDefaut || acces[a.id] === true)
    .sort((a, b) => a.ordre - b.ordre);
}

// Les boutons "Choix rapide" (Dans 1 h, Ce soir, Demain) n'ont pas de sens pour le ramassage scolaire
export const horaireRapidePossible = (service) => service !== "ramassage";

/* ---------- Champs communs ---------- */

const quand = (suffixe = "") => [
  { name: "date", label: "Date" + suffixe, type: "date", required: true },
  { name: "heure", label: "Heure" + suffixe, type: "time", required: true },
];

const retour = [
  { name: "typeTrajet", label: "Type de trajet", type: "choix", required: true, options: [{ v: "simple", l: "Aller simple" }, { v: "ar", l: "Aller-retour" }], defaut: "simple" },
  { name: "dateRetour", label: "Date du retour", type: "date", required: true, si: (v) => v.typeTrajet === "ar" },
  { name: "heureRetour", label: "Heure du retour", type: "time", required: true, si: (v) => v.typeTrajet === "ar" },
  // 16 nov. 2026 (Rebecca : « a l'aller que des bagages cabine, au retour des bagages en soute ») : bagages du retour a part
  // Aeroport (17 nov. 2026) : le vol du retour, pour le suivre aussi dans la journee
  { name: "numeroVolRetour", label: "Numéro de vol du retour", type: "text", placeholder: "ex. LY002", si: (v) => v.typeTrajet === "ar" && v.direction !== undefined && v.numeroVol !== undefined, indice: "Pour suivre le vol le jour du retour (terminal, retard)." },
  { name: "heureVolRetour", label: (v) => (v.direction === "depuis" ? "Heure du vol du retour" : "Heure d'atterrissage du retour"), type: "time", si: (v) => v.typeTrajet === "ar" && v.direction !== undefined && v.numeroVol !== undefined },
  { name: "villeVolRetour", label: (v) => (v.direction === "depuis" ? "Ville de destination du retour" : "Ville de provenance du retour"), type: "text", placeholder: "ex. Paris", si: (v) => v.typeTrajet === "ar" && v.direction !== undefined && v.numeroVol !== undefined, indice: "Facultatif : laissée vide, elle se remplit toute seule d'après le numéro de vol." },
  { name: "bagagesRetour", label: "Bagages en soute au retour (grandes valises)", type: "nombre", min: 0, max: 10, defaut: "0", si: (v) => v.typeTrajet === "ar", get indice() { return TARIFS.bagages.supplementParSoute > 0 ? `${TARIFS.bagages.supplementParSoute} ₪ par bagage en soute. Le nombre du haut compte pour l'aller.` : "Bagages inclus dans le prix. Le nombre du haut compte pour l'aller."; } },
  { name: "attenteMinutes", label: "Attente sur place pendant le trajet", type: "select", si: (v) => v.typeTrajet === "ar", defaut: "0", options: [{ v: "0", l: "Aucune" }, { v: "30", l: "30 minutes" }, { v: "60", l: "1 heure" }, { v: "90", l: "1 h 30" }, { v: "120", l: "2 heures" }], get indice() { return `${TARIFS.attente.toleranceMinutes} minutes offertes, puis ${TARIFS.attente.tarifHeureAttente} ₪ / heure (à la minute).`; } },
];

// Reserver pour quelqu'un d'autre (transport de personnes uniquement)
const passager = [
  { name: "pourAutrui", label: "Je réserve pour quelqu'un d'autre", type: "case" },
  { name: "passagerNom", label: "Nom du passager", type: "text", required: true, si: (v) => !!v.pourAutrui },
  { name: "passagerTel", label: "Téléphone du passager", type: "tel", required: true, si: (v) => !!v.pourAutrui, indice: "Ses coordonnées servent uniquement à organiser le trajet." },
];

// TRAJET PARTAGE (15 nov. 2026) : 1, 2 ou 3 familles sur le meme trajet. Chaque famille indique combien
// d'enfants (ramassage) ou de passagers (transport, aeroport) elle a ; puis comment elles partagent la note.
const nbFam = (v) => Math.max(1, Math.min(3, Number(v.nbFamilles) || 1));
export const partageChamps = (mot) => {
  const pluriel = mot + "s";
  const de = mot === "enfant" ? "d'" : "de ";
  // Transport et aeroport (16 nov. 2026) : combien d'enfants parmi les passagers (un enfant en plus paie moins)
  const enfantsDe = (n) => mot === "enfant" ? [] : [{ name: "enfantsF" + n, label: (v) => (nbFam(v) > 1 ? (n === 1 ? "Dont enfants (votre famille)" : `Dont enfants (famille ${n})`) : "Dont enfants"), type: "nombre", min: 0, max: 6, defaut: "0", si: (v) => nbFam(v) >= n, indice: n === 1 ? "Parmi les passagers. Un enfant en plus paie un supplément réduit." : undefined }];
  return [
    { name: "nbFamilles", label: "Combien de familles partagent ce trajet ?", type: "choix", required: true, defaut: "1", options: [{ v: "1", l: "1 famille" }, { v: "2", l: "2 familles" }, { v: "3", l: "3 familles" }], indice: "Plusieurs familles sur le même trajet : le prix est moins cher pour chacune." },
    { name: "personnesF1", label: (v) => (nbFam(v) > 1 ? `Nombre ${de}${pluriel} de votre famille` : `Nombre ${de}${pluriel}`), type: "nombre", min: 1, max: mot === "enfant" ? 4 : 6, defaut: "1", required: true, indice: mot === "enfant" ? `${TARIFS.partage.inclus} ${pluriel} : prix normal du trajet. Chaque ${mot} en plus : petit supplément.` : `Adultes et enfants compris. ${TARIFS.partage.inclus} ${pluriel} : prix normal du trajet. Chaque ${mot} en plus : petit supplément.` },
    ...enfantsDe(1),
    ...[2, 3].flatMap((n) => [
      { name: "nomF" + n, label: `Nom de la famille ${n}`, type: "text", required: true, si: (v) => nbFam(v) >= n },
      { name: "personnesF" + n, label: `Nombre ${de}${pluriel} de la famille ${n}`, type: "nombre", min: 1, max: mot === "enfant" ? 4 : 6, defaut: "1", required: true, si: (v) => nbFam(v) >= n },
      ...enfantsDe(n),
      // Transport et aeroport (15 nov. 2026) : une famille peut avoir son heure (10 min d'ecart max) et son adresse
      ...(mot === "enfant"
        ? []
        : [
            { name: "heureF" + n, label: `Heure de la famille ${n} (si différente)`, type: "time", si: (v) => nbFam(v) >= n, indice: "Jusqu'à 10 minutes d'écart : même trajet, même prix partagé." },
            { name: "adresseF" + n, label: (v) => `Adresse de ${v.direction === "depuis" ? "dépose" : "prise en charge"} de la famille ${n} (si différente)`, type: "adresse", si: (v) => nbFam(v) >= n, indice: "Une adresse en plus = un arrêt sur le trajet." },
          ]),
    ]),
    // Devis rapide seulement (16 nov. 2026, Rebecca : « que je puisse ne pas rajouter de supplément, pour une copine »)
    ...(mot === "enfant" ? [] : [{ name: "sansSupplementPassagers", label: "Offrir le supplément passagers", type: "case", adminSeul: true, indice: "Coche pour ne compter aucun supplément pour les passagers en plus (une amie, un geste)." }]),
    { name: "modePartage", label: "Comment partager la note ?", type: "choix", required: true, defaut: "enfant", si: (v) => nbFam(v) >= 2, options: [{ v: "enfant", l: mot === "enfant" ? "Par enfant" : "Par personne" }, { v: "egal", l: "Parts égales" }], indice: mot === "enfant" ? "Par enfant : chaque famille paie pour ses enfants. Parts égales : le total divisé par le nombre de familles." : "Par personne : chaque famille paie pour ses passagers. Parts égales : le total divisé par le nombre de familles." },
  ];
};

// 26 nov. 2026 (tests automatiques) : le texte suit la grille (il annonçait encore 30 à 50 ₪)
const urgence = { name: "urgent", label: "C'est urgent", type: "case", get indice() { return `Supplément de ${TARIFS.urgence.standard} ₪ (${TARIFS.urgence.immediate} ₪ si c'est dans l'heure).`; } };
const urgenceLivraison = { name: "urgent", label: "C'est urgent", type: "case", get indice() { return `Supplément de ${TARIFS.livraison.urgence} ₪.`; } };

export const CHAMPS_CLIENT = [
  { name: "nom", label: "Votre nom", type: "text", required: true, autocomplete: "name" },
  { name: "telephone", label: "Votre téléphone", type: "tel", required: true, autocomplete: "tel", indice: "Pour que Rebecca vous confirme la réservation." },
  { name: "moyenPaiement", label: "Moyen de paiement prévu", type: "select", required: true, options: TARIFS.moyensPaiement.map((m) => ({ v: m, l: m })), defaut: TARIFS.moyensPaiement[0], indice: "Le paiement se fait directement avec Rebecca." },
];

// Code promo : affiche juste avant le devis
export const PROMO_CHAMPS = [
  { name: "promoActif", label: "J'ai un code promo", type: "case" },
  { name: "codePromo", label: "Votre code promo", type: "text", placeholder: "Entrez votre code", si: (v) => !!v.promoActif },
];

// 4 déc. 2026 (Rebecca) : d'autres personnes à récupérer (ou à déposer) en route. L'appli range les adresses dans
// le bon ordre, calcule les horaires et le prix complet (somme des tronçons, départ de Netanya). Aller simple seulement.
const etapesChamps = (titre) => [
  { name: "nbEtapes", label: titre, type: "select", defaut: "0", options: [0, 1, 2, 3].map((n) => ({ v: String(n), l: n === 0 ? "Aucune" : String(n) })), si: (v) => v.typeTrajet !== "ar", indice: "Le prix complet et l'ordre de passage se calculent tout seuls." },
  ...[1, 2, 3].flatMap((n) => [
    { name: "etape" + n, label: `Adresse ${n + 1}`, type: "adresse", required: true, si: (v) => v.typeTrajet !== "ar" && Number(v.nbEtapes) >= n },
    { name: "etapeNom" + n, label: `Qui à l'adresse ${n + 1} ? (facultatif)`, type: "text", placeholder: "ex. ma fille et ma petite-fille", si: (v) => v.typeTrajet !== "ar" && Number(v.nbEtapes) >= n },
  ]),
];
export const etapesDe = (v) => [1, 2, 3].slice(0, Math.max(0, Math.min(3, Number(v && v.nbEtapes) || 0))).map((n) => ({ adresse: v["etape" + n], nom: String(v["etapeNom" + n] || "").trim().slice(0, 80) })).filter((e) => e.adresse && String(e.adresse.label || "").trim());

/* ---------- Un formulaire par service ---------- */

export const FORMULAIRES = {
  transport: [
    { name: "depart", label: "Adresse de départ", type: "adresse", required: true },
    { name: "arrivee", label: "Adresse d'arrivée", type: "adresse", required: true },
    ...quand(),
    ...partageChamps("passager"),
    { name: "bagages", label: (v) => (v.typeTrajet === "ar" ? "Bagages en soute à l'aller (grandes valises)" : "Bagages en soute (grandes valises)"), type: "nombre", min: 0, max: 10, defaut: "0", get indice() { return TARIFS.bagages.supplementParSoute > 0 ? `Petit sac et valise cabine : gratuits. ${TARIFS.bagages.supplementParSoute} ₪ par bagage en soute.` : "Bagages inclus dans le prix (pour prévoir la place dans la voiture)."; } },
    ...retour,
    ...etapesChamps("Autres adresses en route (personnes à récupérer ou à déposer)"),
    urgence,
    ...passager,
    { name: "infos", label: "Informations complémentaires", type: "texte-long" },
  ],

  aeroport: [
    { name: "direction", label: "Que souhaitez-vous ?", type: "choix", required: true, options: [{ v: "vers", l: "Aller à l'aéroport" }, { v: "depuis", l: "Arriver à l'aéroport" }], defaut: "vers" },
    { name: "adresse", label: (v) => (v.direction === "depuis" ? "Adresse de destination" : "Adresse de prise en charge"), type: "adresse", required: true },
    // 4 déc. 2026 (Rebecca) : souvent le client ne l'a pas → facultatif ; l'heure du vol suffit
    { name: "numeroVol", label: "Numéro de vol (si vous l'avez)", type: "text", placeholder: "ex. LY001" },
    // 17 nov. 2026 : ville du vol (Paris, Lyon...) ; laissee vide, elle vient toute seule du tableau de l'aeroport
    { name: "villeVol", label: (v) => (v.direction === "depuis" ? "Ville de provenance" : "Ville de destination"), type: "text", placeholder: "ex. Paris", indice: "Facultatif : laissée vide, elle se remplit toute seule d'après le numéro de vol." },
    { name: "compagnie", label: "Compagnie aérienne", type: "text" },
    { name: "terminal", label: "Terminal", type: "select", defaut: "", options: [{ v: "", l: "Je ne sais pas" }, { v: "1", l: "Terminal 1" }, { v: "3", l: "Terminal 3" }] },
    { name: "heureVol", label: (v) => (v.direction === "depuis" ? "Heure d'atterrissage" : "Heure du vol"), type: "time", required: true },
    { name: "volInterieur", label: "Vol intérieur (Eilat…) : 1 h avant suffit", type: "case" },
    ...quand(" souhaitée"),
    ...partageChamps("passager"),
    { name: "valises", label: (v) => (v.typeTrajet === "ar" ? "Bagages en soute à l'aller (grandes valises)" : "Bagages en soute (grandes valises)"), type: "nombre", min: 0, max: 10, defaut: "0", get indice() { return TARIFS.bagages.supplementParSoute > 0 ? `Petit sac et valise cabine : gratuits. ${TARIFS.bagages.supplementParSoute} ₪ par bagage en soute.` : "Bagages inclus dans le prix (pour prévoir la place dans la voiture)."; } },
    ...retour,
    ...etapesChamps("Autres personnes à récupérer (ou à déposer) en route"),
    urgence,
    ...passager,
    { name: "infos", label: "Informations complémentaires", type: "texte-long" },
  ],

  livraison: [
    { name: "recuperation", label: "Adresse de récupération", type: "adresse", required: true },
    { name: "livraison", label: "Adresse de livraison", type: "adresse", required: true },
    { name: "destinataire", label: "Nom du destinataire", type: "text", required: true },
    { name: "telDestinataire", label: "Téléphone du destinataire", type: "tel", required: true },
    { name: "typeColis", label: "Que livrer ?", type: "select", required: true, defaut: "Colis", options: ["Colis", "Clés", "Documents", "Enveloppes", "Achats", "Petit objet"].map((x) => ({ v: x, l: x })) },
    { name: "nbColis", label: "Nombre de colis ou d'objets", type: "nombre", min: 1, max: 30, defaut: "1", indice: "Pour que Rebecca s'organise. Le prix dépend du nombre d'adresses, pas du nombre de colis." },
    ...quand(),
    { name: "nbLivraisons", label: "Nombre de livraisons", type: "select", defaut: "1", options: [1, 2, 3, 4, 5].map((n) => ({ v: String(n), l: String(n) })), indice: `${TARIFS.arretsSupplementaires.netanya} ₪ par livraison supplémentaire dans Netanya ou sur la route ; plus loin, le trajet est ajouté au devis.` },
    ...[2, 3, 4, 5].map((n) => ({ name: "arretL" + n, label: `Adresse de la livraison ${n}`, type: "adresse", required: true, si: (v) => Number(v.nbLivraisons) >= n })),
    urgenceLivraison,
    { name: "infos", label: "Instructions particulières", type: "texte-long" },
  ],

  courses: [
    { name: "typePrestation", label: "Que souhaitez-vous ?", type: "choix", required: true, defaut: "recuperer", options: [{ v: "recuperer", l: "Récupérer des achats déjà payés" }, { v: "courses", l: "Que je fasse vos courses" }] },
    { name: "articles", label: "Nombre d'articles", type: "nombre", min: 1, max: 100, required: true, defaut: "1", get indice() { const m = (l) => (Array.isArray(l) && l.length ? Math.max(...l.map((x) => Number(x.max) || 0)) : 10); return `Au-delà de ${m(TARIFS.courses.achatsDejaPayes)} articles à récupérer (${m(TARIFS.courses.courseFaiteParRebecca)} si je fais les courses) : sur devis.`; } },
    { name: "magasin", label: "Magasin", type: "text", required: true },
    { name: "liste", label: (v) => (v.typePrestation === "courses" ? "Liste des courses" : "Description des achats à récupérer"), type: "texte-long", required: true },
    { name: "avanceArgent", label: "Rebecca avance l'argent des achats", type: "case", si: (v) => v.typePrestation === "courses", indice: "Sans frais en plus : les achats vous sont facturés à part, au prix du ticket." },
    { name: "montantTicket", label: "Montant estimé du ticket (₪)", type: "nombre", min: 0, max: 5000, si: (v) => v.typePrestation === "courses" && v.avanceArgent },
    { name: "paiementAchats", label: "Paiement des achats", type: "select", required: true, defaut: "Espèces", options: TARIFS.moyensPaiement.map((m) => ({ v: m, l: m })) },
    { name: "livraison", label: "Adresse de livraison", type: "adresse", required: true },
    ...quand(),
  ],

  hatan_kala: [
    { name: "depart", label: "Adresse de départ", type: "adresse", required: true },
    { name: "arrivee", label: "Adresse d'arrivée (lieu de l'événement)", type: "adresse", required: true },
    ...quand(),
    { name: "nbArrets", label: "Arrêts supplémentaires", type: "select", defaut: "0", options: [0, 1, 2, 3].map((n) => ({ v: String(n), l: n === 0 ? "Aucun" : String(n) })), indice: `${TARIFS.arretsSupplementaires.netanya} ₪ par arrêt dans Netanya ou sur la route ; plus loin, le trajet est ajouté au devis.` },
    ...[1, 2, 3].map((n) => ({ name: "arretH" + n, label: `Adresse de l'arrêt ${n}`, type: "adresse", required: true, si: (v) => Number(v.nbArrets) >= n })),
    { name: "vehiculeReserve", label: "Mise à disposition du véhicule sur la durée", type: "case", indice: "Devis personnalisé." },
    { name: "decoration", label: "Décoration du véhicule (+150 ₪)", type: "case" },
    ...passager,
    { name: "programme", label: "Programme et horaires", type: "texte-long", required: true, placeholder: "Adresses, horaires, déroulé de la journée…" },
  ],

  demenagement: [
    { name: "typeDemenagement", label: "Volume à déménager", type: "choix", required: true, defaut: "valises", options: [{ v: "valises", l: "Quelques valises ou petits objets" }, { v: "cartons", l: "Plusieurs cartons" }, { v: "important", l: "Volume important ou objets lourds" }] },
    { name: "depart", label: "Adresse de départ", type: "adresse", required: true },
    { name: "arrivee", label: "Adresse d'arrivée", type: "adresse", required: true },
    ...quand(),
    { name: "cartons", label: "Nombre de cartons", type: "nombre", min: 0, max: 200, defaut: "0", si: (v) => v.typeDemenagement !== "valises" },
    { name: "objets", label: "Type d'objets", type: "texte-long", required: true },
    { name: "etageDepart", label: "Étage au départ", type: "nombre", min: 0, max: 40, defaut: "0" },
    { name: "ascenseurDepart", label: "Ascenseur au départ", type: "select", defaut: "non", options: ouiNon },
    { name: "etageArrivee", label: "Étage à l'arrivée", type: "nombre", min: 0, max: 40, defaut: "0" },
    { name: "ascenseurArrivee", label: "Ascenseur à l'arrivée", type: "select", defaut: "non", options: ouiNon },
    { name: "manutention", label: "Besoin d'aide pour porter (manutention)", type: "case", indice: "Prix communiqué sur devis." },
    { name: "trajets", label: "Nombre de trajets prévus", type: "nombre", min: 1, max: 5, defaut: "1" },
  ],

  ramassage: [
    { name: "frequence", label: "Fréquence", type: "choix", required: true, defaut: "unique", options: [{ v: "unique", l: "Une seule fois" }, { v: "semaine", l: "Forfait à la semaine" }] },
    { name: "trajetsRamassage", label: "Quels trajets ?", type: "choix", required: true, defaut: "matin", options: [{ v: "matin", l: "Matin : domicile → école" }, { v: "apres", l: "Après-midi : école → domicile" }, { v: "deux", l: "Les deux" }] },
    ...partageChamps("enfant"),
    { name: "enfant", label: (v) => (Number(v.personnesF1) > 1 || nbFam(v) > 1 ? "Prénom de vos enfants" : "Prénom de l'enfant"), type: "text", required: true, indice: "Avec un compte, choisissez votre enfant enregistré : ses informations se remplissent seules." },
    { name: "classe", label: "Classe", type: "text" },
    { name: "telUrgence", label: "Téléphone en cas d'urgence", type: "tel", required: true },
    { name: "personnesAutorisees", label: "Personnes autorisées à récupérer ou accueillir l'enfant", type: "texte-long", required: true, placeholder: "Nom, téléphone et lien avec l'enfant", indice: "Rebecca ne remet l'enfant qu'à ces personnes." },
    { name: "domicile", label: "Adresse du domicile", type: "adresse", required: true },
    { name: "ecole", label: "Adresse de l'école", type: "adresse", required: true },
    { name: "date", label: (v) => (v.frequence === "semaine" ? "Premier jour" : "Date"), type: "date", required: true },
    { name: "heure", label: (v) => (v.trajetsRamassage === "apres" ? "Heure de sortie de l'école" : "Heure de prise en charge au domicile"), type: "time", required: true },
    { name: "heure2", label: "Heure de sortie de l'école", type: "time", required: true, si: (v) => v.trajetsRamassage === "deux" },
    ...["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"].map((j, i) => ({
      name: "jour" + i,
      label: j,
      type: "case",
      si: (v) => v.frequence === "semaine",
      ...(i === 0 ? { indice: "Cochez les jours souhaités. Tarif régulier : 25 ₪ le trajet ou 45 ₪ l'aller-retour par jour (2 enfants de la même famille : 30 ₪ ou 55 ₪)." } : {}),
    })),
    { name: "infos", label: "Informations utiles (code du portail, allergies à connaître…)", type: "texte-long" },
  ],

  attente: [
    ...quand(" de début"),
    { name: "dureeHeures", label: "Durée", type: "select", required: true, defaut: "1", options: [1, 2, 3, 4, 5, 6, 7, 8].map((h) => ({ v: String(h), l: h === 1 ? "1 heure (minimum)" : `${h} heures` })) },
    { name: "dureeSupp", label: "Minutes en plus", type: "select", defaut: "0", options: [{ v: "0", l: "Aucune" }, { v: "15", l: "15 min" }, { v: "30", l: "30 min" }, { v: "45", l: "45 min" }] },
    { name: "depart", label: "Adresse de prise en charge", type: "adresse", required: true },
    { name: "arrivee", label: "Lieu principal", type: "adresse", required: true, indice: "Hors de Netanya, le trajet aller-retour est ajouté au devis." },
    { name: "lieux", label: "Autres lieux (facultatif)", type: "texte-long", placeholder: "Autres adresses concernées" },
    { name: "nbArrets", label: "Arrêts supplémentaires", type: "select", defaut: "0", options: [0, 1, 2, 3].map((n) => ({ v: String(n), l: n === 0 ? "Aucun" : String(n) })), indice: `${TARIFS.arretsSupplementaires.netanya} ₪ par arrêt dans Netanya ou sur la route ; plus loin, le trajet est ajouté au devis.` },
    ...[1, 2, 3].map((n) => ({ name: "arretH" + n, label: `Adresse de l'arrêt ${n}`, type: "adresse", required: true, si: (v) => Number(v.nbArrets) >= n })),
    { name: "programme", label: "Programme", type: "texte-long", required: true },
    ...passager,
    { name: "infos", label: "Informations complémentaires", type: "texte-long" },
  ],
};

/* ---------- Valeurs par defaut ---------- */

export function valeursInitiales(service) {
  const v = {};
  for (const c of [...FORMULAIRES[service], ...CHAMPS_CLIENT, ...PROMO_CHAMPS]) {
    if (c.defaut !== undefined) v[c.name] = c.defaut;
    else if (c.type === "case") v[c.name] = false;
    else v[c.name] = "";
  }
  return v;
}

/* ---------- Pre-remplissage (compte client, enfant enregistre, "Refaire" / "Modifier") ---------- */

// Coordonnees du compte connecte -> champs "Votre nom", "Votre telephone", "Moyen de paiement"
export function valeursDepuisProfil(profil) {
  if (!profil) return {};
  const r = {};
  const nom = [profil.prenom, profil.nom].filter(Boolean).join(" ").trim();
  if (nom) r.nom = nom;
  if (profil.telephone) r.telephone = profil.telephone;
  const moyen = (profil.moyensPreferes || []).find((m) => TARIFS.moyensPaiement.includes(m));
  if (moyen) r.moyenPaiement = moyen;
  return r;
}

// Enfant enregistre dans "Mes informations" -> champs du ramassage scolaire (l'adresse de l'ecole reste a choisir)
export function remplirDepuisEnfant(enfant) {
  if (!enfant) return {};
  const r = {
    enfant: enfant.prenom || "",
    classe: enfant.classe || "",
    telUrgence: enfant.telephoneUrgence || "",
    personnesAutorisees: enfant.personnesAutorisees || "",
  };
  if (enfant.adresse) r.domicile = { label: enfant.adresse };
  return r;
}

// Une adresse enregistree n'a pas toujours ses coordonnees : sans elles, le client la choisit a nouveau
const adresseRelue = (a) => {
  if (!a || typeof a !== "object" || !a.label) return "";
  const r = { label: String(a.label) };
  if (typeof a.lat === "number" && typeof a.lon === "number") {
    r.lat = a.lat;
    r.lon = a.lon;
  }
  return r;
};

// Details d'une ancienne demande ou d'un favori -> valeurs du formulaire.
// garderDate = true pour "Modifier" (meme jour) ; false pour "Refaire ce trajet" (nouvelle date a choisir).
export function valeursDepuisDetails(service, details, garderDate = false) {
  const v = valeursInitiales(service);
  if (!FORMULAIRES[service] || !details) return v;
  const exclus = garderDate ? new Set(["promoActif", "codePromo"]) : new Set(["date", "heure", "dateRetour", "heureRetour", "urgent", "promoActif", "codePromo"]);
  for (const c of FORMULAIRES[service]) {
    if (exclus.has(c.name) || !(c.name in details)) continue;
    const val = details[c.name];
    if (c.type === "adresse") v[c.name] = adresseRelue(val);
    else if (c.type === "case") v[c.name] = val === true;
    else v[c.name] = val === null || val === undefined ? "" : String(val);
  }
  return v;
}

// adminSeul : champ reserve a Rebecca (Devis rapide), jamais montre ni lu sur le site des clientes
export const champsVisibles = (service, v, admin = false) => FORMULAIRES[service].filter((c) => (admin || !c.adminSeul) && (!c.si || c.si(v)));
export const libelle = (c, v) => (typeof c.label === "function" ? c.label(v) : c.label);

/* ---------- Validation : uniquement ce qui est visible ET obligatoire ---------- */

export function valider(service, v) {
  const erreurs = {};
  for (const c of [...champsVisibles(service, v), ...CHAMPS_CLIENT]) {
    if (!c.required) continue;
    const val = v[c.name];
    if (c.type === "adresse") {
      if (!val || !String(val.label || "").trim()) erreurs[c.name] = "Merci d'indiquer l'adresse.";
    } else if (val === "" || val === undefined || val === null) {
      erreurs[c.name] = "Ce champ est obligatoire.";
    }
  }
  Object.assign(erreurs, validerPassager(v));
  // 19 nov. 2026 (tests) : un retour avant l'aller etait accepte (ex. aller le 20 a 9h, retour le 19 a 10h20)
  if (v.typeTrajet === "ar" && /^\d{4}-\d{2}-\d{2}$/.test(v.date || "") && /^\d{4}-\d{2}-\d{2}$/.test(v.dateRetour || "")
    && `${v.dateRetour}T${v.heureRetour || "23:59"}` <= `${v.date}T${v.heure || "00:00"}`) {
    erreurs.dateRetour = "Le retour doit être après l'aller : vérifiez la date et l'heure du retour.";
  }
  if (service === "ramassage" && v.frequence === "semaine" && ![0, 1, 2, 3, 4, 5].some((i) => v["jour" + i])) erreurs.jour0 = "Choisissez au moins un jour.";
  if (v.telephone && String(v.telephone).replace(/\D/g, "").length < 9) erreurs.telephone = "Numéro de téléphone trop court.";
  if (v.telDestinataire && String(v.telDestinataire).replace(/\D/g, "").length < 9) erreurs.telDestinataire = "Numéro de téléphone trop court.";
  if (service === "ramassage" && v.telUrgence && String(v.telUrgence).replace(/\D/g, "").length < 9) erreurs.telUrgence = "Numéro de téléphone trop court.";
  return erreurs;
}

/* ---------- Quel trajet faut-il calculer (pour la distance) ---------- */

export function trajetACalculer(service, v) {
  let a = null;
  let b = null;
  if (service === "transport" || service === "hatan_kala" || service === "demenagement" || service === "attente") [a, b] = [v.depart, v.arrivee];
  if (service === "livraison") [a, b] = [v.recuperation, v.livraison];
  if (service === "aeroport") [a, b] = v.direction === "depuis" ? [AEROPORT, v.adresse] : [v.adresse, AEROPORT];
  if (service === "courses") [a, b] = [DEPART_ACTIVITE, v.livraison];
  if (service === "ramassage") [a, b] = [v.domicile, v.ecole];
  if (!a || !b) return null;
  if (typeof a.lat !== "number" || typeof b.lat !== "number") return null;
  return { depart: a, arrivee: b };
}

/* ---------- Formulaire -> demande pour le moteur de calcul ---------- */

const nb = (x) => Number(x) || 0;

// Zones (grille) des adresses d'arret : une entree par arret, null si la ville n'est pas dans la grille
const zonesArrets = (v, prefixe, nombre) =>
  Array.from({ length: Math.max(0, nombre || 0) }, (_, i) => detecterZone(v[prefixe + (prefixe === "arretL" ? i + 2 : i + 1)] && v[prefixe + (prefixe === "arretL" ? i + 2 : i + 1)].label));

// Familles qui partagent le trajet : [{ nom, personnes }] (une seule = pas de partage).
// Anciennes demandes (champ « passagers ») : une famille avec ce nombre de passagers.
export function familles(v) {
  const n = Math.max(1, Math.min(3, Number(v.nbFamilles) || 1));
  const compte = (x, defaut = 1) => Math.max(1, Math.min(6, Math.round(Number(x)) || defaut));
  const enfants = (k, personnes) => Math.max(0, Math.min(personnes, Math.round(Number(v["enfantsF" + k])) || 0));
  const liste = [{ nom: n > 1 ? String(v.nom || "").trim() || "Votre famille" : String(v.nom || "").trim(), personnes: compte(v.personnesF1 !== undefined && v.personnesF1 !== "" ? v.personnesF1 : v.passagers) }];
  if (enfants(1, liste[0].personnes)) liste[0].enfants = enfants(1, liste[0].personnes);
  for (let k = 2; k <= n; k++) {
    const f = { nom: String(v["nomF" + k] || "").trim() || `Famille ${k}`, personnes: compte(v["personnesF" + k]) };
    if (enfants(k, f.personnes)) f.enfants = enfants(k, f.personnes);
    if (/^\d{2}:\d{2}$/.test(v["heureF" + k] || "")) f.heure = v["heureF" + k];
    if (v["adresseF" + k] && typeof v["adresseF" + k] === "object" && String(v["adresseF" + k].label || "").trim()) f.adresse = v["adresseF" + k];
    liste.push(f);
  }
  return liste;
}

export function versDemande(service, v, route, maintenantMs = Date.now()) {
  const d = { service, date: v.date, heure: v.heure };
  const trajet = trajetACalculer(service, v);
  if (route) d.aller = { km: route.km, minutes: route.minutes };
  // 4 déc. 2026 : itinéraire calculé (plusieurs adresses ou hors Netanya) → prix = somme des tronçons
  if (route && Array.isArray(route.troncons) && route.troncons.length) {
    d.troncons = route.troncons;
    if (route.approche) d.approche = route.approche;
  }

  if (service === "transport" || service === "aeroport") {
    const [dep, arr] = service === "aeroport"
      ? (v.direction === "depuis" ? [AEROPORT, v.adresse] : [v.adresse, AEROPORT])
      : [v.depart, v.arrivee];
    d.zoneDepart = detecterZone(dep && dep.label);
    d.zoneArrivee = detecterZone(arr && arr.label);
    d.allerRetour = v.typeTrajet === "ar";
    if (d.allerRetour) {
      d.dateRetour = v.dateRetour;
      d.heureRetour = v.heureRetour;
      d.attenteMinutes = nb(v.attenteMinutes);
    }
    d.arrets = nb(v.arrets);
    d.urgent = !!v.urgent;
    d.bagagesSoute = nb(service === "aeroport" ? v.valises : v.bagages);
    if (v.typeTrajet === "ar" && nb(v.bagagesRetour) > 0) d.bagagesSouteRetour = nb(v.bagagesRetour);
  }

  if (service === "livraison") {
    d.zoneDepart = detecterZone(v.recuperation && v.recuperation.label);
    d.zoneArrivee = detecterZone(v.livraison && v.livraison.label);
    d.arretsZones = zonesArrets(v, "arretL", Number(v.nbLivraisons) - 1);
    d.urgent = !!v.urgent;
    if (v.formuleLD) d.formuleLD = v.formuleLD;
  }

  if (service === "courses") {
    d.articles = nb(v.articles);
    d.courseFaiteParRebecca = v.typePrestation === "courses";
    d.rebeccaAvanceArgent = d.courseFaiteParRebecca && !!v.avanceArgent;
    d.montantTicket = nb(v.montantTicket);
    d.zoneArrivee = detecterZone(v.livraison && v.livraison.label);
  }

  if (service === "hatan_kala") {
    d.zoneDepart = detecterZone(v.depart && v.depart.label);
    d.zoneArrivee = detecterZone(v.arrivee && v.arrivee.label);
    d.arretsZones = zonesArrets(v, "arretH", Number(v.nbArrets));
    d.vehiculeReserve = !!v.vehiculeReserve;
    d.decoration = !!v.decoration;
  }

  if (service === "demenagement") {
    d.categorie = v.typeDemenagement;
    d.zoneDepart = detecterZone(v.depart && v.depart.label);
    d.zoneArrivee = detecterZone(v.arrivee && v.arrivee.label);
    d.etageDepart = nb(v.etageDepart);
    d.ascenseurDepart = v.ascenseurDepart;
    d.etageArrivee = nb(v.etageArrivee);
    d.ascenseurArrivee = v.ascenseurArrivee;
    d.manutention = !!v.manutention;
    d.trajets = nb(v.trajets) || 1;
  }

  if (service === "ramassage") {
    d.zoneDepart = detecterZone(v.domicile && v.domicile.label);
    d.zoneArrivee = detecterZone(v.ecole && v.ecole.label);
    d.frequence = v.frequence;
    d.trajets = v.trajetsRamassage === "deux" ? 2 : 1;
    d.heure2 = v.heure2;
    d.joursSemaine = [0, 1, 2, 3, 4, 5].filter((i) => v["jour" + i]);
  }

  if (service === "attente") {
    d.dureeMinutes = nb(v.dureeHeures) * 60 + nb(v.dureeSupp);
    d.zoneDepart = detecterZone(v.depart && v.depart.label);
    d.zoneArrivee = detecterZone(v.arrivee && v.arrivee.label);
    d.arretsZones = zonesArrets(v, "arretH", Number(v.nbArrets));
  }

  if (["transport", "aeroport", "ramassage"].includes(service)) {
    const f = familles(v);
    d.familles = f;
    d.personnes = f.reduce((n, x) => n + x.personnes, 0);
    if (service !== "ramassage") {
      d.passagers = d.personnes;
      d.enfants = f.reduce((n, x) => n + (x.enfants || 0), 0);
      if (v.sansSupplementPassagers) d.sansSupplementPersonnes = true; // case reservee a Rebecca (Devis rapide)
    }
    else d.nbEnfants = d.personnes;
    d.partageMode = v.modePartage === "egal" ? "egal" : "enfant";
    if (service !== "ramassage") {
      // une adresse differente = un arret ; une heure a plus de 10 min de celle du trajet = Rebecca confirme
      const ecart = (TARIFS.ramassage && typeof TARIFS.ramassage.regroupementMinutes === "number" ? TARIFS.ramassage.regroupementMinutes : 10);
      const enMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
      const cle = (a) => (a && typeof a.lat === "number" ? `${a.lat.toFixed(3)},${a.lon.toFixed(3)}` : String((a && a.label) || "").trim().toLowerCase());
      const base = cle(service === "aeroport" ? v.adresse : v.depart);
      d.arrets = (d.arrets || 0) + new Set(f.filter((x) => x.adresse && cle(x.adresse) !== base).map((x) => cle(x.adresse))).size;
      d.famillesHorsDelai = /^\d{2}:\d{2}$/.test(v.heure || "") ? f.filter((x) => x.heure && Math.abs(enMin(x.heure) - enMin(v.heure)) > ecart).map((x) => x.nom) : [];
    }
  }

  if (v.urgent && v.date && v.heure) {
    d.minutesAvantDepart = Math.round((localVersUtc(v.date, v.heure) - maintenantMs) / 60000);
  }
  d.codePromo = v.promoActif ? String(v.codePromo || "").trim() : "";
  d._trajet = !!trajet;
  return d;
}

/* ---------- Le calcul a-t-il besoin de la distance ? ---------- */

export const besoinDistance = (service, v) => {
  if (["transport", "aeroport", "livraison", "ramassage"].includes(service)) return true;
  if (service === "hatan_kala") return true; // optionnel mais ameliore le prix
  if (service === "demenagement") return v.typeDemenagement !== "important";
  return false;
};

// Le client ne voit JAMAIS les alertes internes (rentabilite, gain) : seulement ce qui le concerne
export const aConfirmerClient = (devis) => ((devis && devis.aConfirmer) || []).filter((a) => !/^Rentabilité/.test(a));

/* ---------- Message WhatsApp (resume complet de la demande) ---------- */

export function texteValeur(c, val) {
  if (c.type === "adresse") return val && val.label ? val.label : "";
  if (c.type === "case") return val ? "Oui" : "";
  if (c.type === "choix" || c.type === "select") {
    const o = (c.options || []).find((x) => x.v === val);
    return o ? o.l : String(val ?? "");
  }
  if (c.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(val || "")) {
    const [a, m, j] = val.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, j, 12)).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  return val === undefined || val === null ? "" : String(val);
}

export function messageWhatsApp(service, v, devis) {
  const s = SERVICES.find((x) => x.id === service);
  const a = ACTIVITES[s.activite];
  const lignes = [`Bonjour Rebecca, nouvelle demande : ${s.titre}`, a ? `Espace : ${a.titre}` : "", ""].filter((l, i) => i !== 1 || l);
  for (const c of champsVisibles(service, v)) {
    const t = texteValeur(c, v[c.name]);
    if (t !== "" && t !== "0" && !(c.type === "texte-long" && !t.trim())) lignes.push(`${libelle(c, v)} : ${t}`);
  }
  lignes.push("", `Nom : ${v.nom}`, `Téléphone : ${v.telephone}`, `Paiement prévu : ${v.moyenPaiement}`);
  if (devis) {
    lignes.push("");
    if (devis.devis) lignes.push("Prix : sur devis");
    else if (devis.total != null) lignes.push(`Estimation : ${devis.total} ₪`);
    else lignes.push("Prix : à confirmer");
    const promo = devis.details && devis.details.promo;
    if (promo && promo.statut === "applique") lignes.push(`Code promo : ${promo.code} (-${promo.reduction} ₪)`);
    for (const a of aConfirmerClient(devis)) lignes.push(`• ${a}`);
    const partage = devis.details && devis.details.partage;
    if (partage) lignes.push("", ...lignesPartage(partage, service === "ramassage" ? "enfant" : "passager"));
  }
  lignes.push("", "Merci de me confirmer la disponibilité.");
  return lignes.join("\n");
}
