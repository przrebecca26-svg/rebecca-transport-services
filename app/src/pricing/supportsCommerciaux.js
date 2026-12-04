// MES SUPPORTS COMMERCIAUX (admin, Rebecca seule) - 3 decembre 2026.
// 1. « Exporter ma grille » : grilles PDF fabriquees a partir des VRAIS tarifs du site (source unique des prix) :
//    moteur de prix (TARIFS, avec les reglages enregistres), reglages restaurants, grille des espaces pros,
//    catalogue Beaute / Epoxy / Digital tel qu'il est publie (ajustement de l'activite compris, jamais un prix prive).
//    Rien n'est recopie a la main : si un prix change sur le site, la grille exportee change avec lui.
// 2. Mes documents : PDF et JPG classes par activite et par prospect, version datee, niveau public / commercial /
//    confidentiel. Stockes dans la collection supportsCommerciaux (regles v43 : Rebecca seule, jamais public).
import { A4, couper, fabriquerPdfPages } from "./pdfSimple.js";
import { avecAjustement, libellePrix, libelleDuree } from "./catalogue.js";
import { grilleKm } from "./commercants.js";
import { PALIER_VOLUME } from "./restos.js";
import { MIN_HEURES } from "./creneauxResto.js";
import { CONDITIONS_ACTIVITE, conditionsCoursier, conditionsPros, conditionsRestaurants } from "./conditionsCommerciales.js";

const NOIR = "#141214";
const ROSE = "#e7a9b4";
const OR = "#c9967a";
const CREME = "#faf6f2";
const GRIS = "#6b5d60";
const shek = (n) => `${(Math.round(Number(n || 0) * 100) / 100).toLocaleString("fr-FR")} ₪`;
const pct = (x) => `${Math.round(Number(x || 0) * 100)} %`;
const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);

export const ACTIVITES_SUPPORTS = [
  { v: "general", l: "Rebecca Services (général)" },
  { v: "coursier", l: "Coursier et livraison" },
  { v: "transport", l: "Transport privé et aéroport" },
  { v: "ramassage", l: "Ramassage scolaire" },
  { v: "restos", l: "Restaurants partenaires" },
  { v: "pros", l: "Professionnels partenaires" },
  { v: "nails", l: "Nails Prestige" },
  { v: "hair", l: "Prestige Hair" },
  { v: "slim", l: "Prestige Slim & Lift" },
  { v: "regenx", l: "RegenX" },
  { v: "epoxy", l: "Boutique Epoxy" },
  { v: "digital", l: "Digital & Applications" },
];
export const libelleActivite = (v) => (ACTIVITES_SUPPORTS.find((a) => a.v === v) || ACTIVITES_SUPPORTS[0]).l;
export const NIVEAUX = [
  { v: "public", l: "Public (peut être diffusé)" },
  { v: "commercial", l: "Commercial (envoyé à un prospect)" },
  { v: "confidentiel", l: "Confidentiel (moi seule)" },
];

/* ---------- Grilles à partir des vrais tarifs ---------- */
// Une grille = { id, titre, sousTitre, activite, sections: [{ titre, lignes: [{ libelle, valeur }], notes: [] }] }
const paliersEnLignes = (paliers) => (paliers || []).map((p) => ({ libelle: `Jusqu'à ${p.kmMax} km`, valeur: shek(p.prix) }));

export function grilleCoursierTransport(t) {
  const zones = Object.entries(t.zones || {}).filter(([id, z]) => z && z.grilleB && id !== "netanya").map(([, z]) => z); // Netanya : prix selon la distance (voir « Comment le prix est calculé »)
  const tr = t.transport || {};
  const liv = t.livraison || {};
  const c = t.courses || {};
  const hk = t.hatanKala || {};
  const dem = t.demenagement || {};
  const nuit = t.nuit || [];
  const sections = [
    {
      titre: "Transport privé : prix selon la distance (départ Netanya)",
      lignes: paliersEnLignes(tr.paliers),
      notes: [
        tr.auDelaParKm ? `Au-delà de ${((tr.paliers || []).slice(-1)[0] || {}).kmMax || 50} km : ${shek(((tr.paliers || []).slice(-1)[0] || {}).prix)} + ${shek(tr.auDelaParKm)} par km en plus.` : "",
        tr.remiseAllerRetour ? `Aller-retour : chaque trajet ${pct(tr.remiseAllerRetour)} de moins.` : "",
        t.netanyaPlafond ? `Course dans Netanya : ${shek(t.netanyaPlafond.prix)} au maximum (jusqu'à ${t.netanyaPlafond.kmMax} km).` : "",
      ].filter(Boolean),
    },
    {
      titre: "Villes de la grille (prix fixes)",
      lignes: zones.map((z) => ({ libelle: z.nom, valeur: z.grilleB.simple === z.grilleB.parTrajetAR ? shek(z.grilleB.simple) : `${shek(z.grilleB.simple)} · aller-retour ${shek(z.grilleB.parTrajetAR)} par trajet` })),
      notes: [],
    },
    {
      titre: "Livraison (colis, clés, documents, achats)",
      lignes: paliersEnLignes(liv.paliers),
      notes: [liv.minimum ? `Minimum ${shek(liv.minimum)}.` : "", liv.urgence ? `Urgence : +${shek(liv.urgence)}.` : "", "Au-delà du dernier palier : sur devis."].filter(Boolean),
    },
    {
      titre: "Courses et achats",
      lignes: [
        ...(c.achatsDejaPayes || []).map((x) => ({ libelle: `Récupérer des achats déjà payés, jusqu'à ${x.max} articles`, valeur: shek(x.prix) })),
        ...(c.courseFaiteParRebecca || []).map((x) => ({ libelle: `Je fais les courses, jusqu'à ${x.max} articles`, valeur: shek(x.prix) })),
      ],
      notes: ["Au-delà : sur devis. Le montant des achats est payé à part."],
    },
    {
      titre: "Hatan & Kala, petit déménagement, attente",
      lignes: [
        hk.base != null && { libelle: "Hatan & Kala : transport", valeur: `à partir de ${shek(hk.base)}` },
        hk.decoration != null && { libelle: "Hatan & Kala : décoration du véhicule", valeur: `+${shek(hk.decoration)}` },
        hk.prestationHorsNetanya != null && { libelle: "Hatan & Kala : hors Netanya", valeur: `+${shek(hk.prestationHorsNetanya)}` },
        dem.valises != null && { libelle: "Déménagement : valises ou petits objets", valeur: `à partir de ${shek(dem.valises)}` },
        dem.cartons != null && { libelle: "Déménagement : plusieurs cartons", valeur: `à partir de ${shek(dem.cartons)}` },
        dem.parEtageSansAscenseur != null && { libelle: "Étage sans ascenseur", valeur: `+${shek(dem.parEtageSansAscenseur)} par étage` },
        t.attente && t.attente.tarifHeure != null && { libelle: "Mise à disposition", valeur: `${shek(t.attente.tarifHeure)} de l'heure${t.attente.miseADispositionMinHeures ? `, ${t.attente.miseADispositionMinHeures} h minimum` : ""}` },
        t.attente && t.attente.tarifHeureAttente != null && { libelle: "Attente", valeur: `${shek(t.attente.tarifHeureAttente)} de l'heure` },
      ].filter(Boolean),
      notes: t.attente && t.attente.toleranceMinutes ? [`Attente : ${t.attente.toleranceMinutes} min de tolérance, puis le tarif de l'attente.`] : [],
    },
    {
      titre: "Suppléments",
      lignes: [
        ...nuit.map((n) => ({ libelle: `Nuit ${n.de || ""}${n.a ? "–" + n.a : ""}`.trim(), valeur: `+${pct(n.pourcentage)}` })),
        t.urgence && t.urgence.standard != null && { libelle: "Urgence", valeur: `+${shek(t.urgence.standard)}` },
        t.urgence && t.urgence.immediate != null && { libelle: "Urgence dans l'heure", valeur: `+${shek(t.urgence.immediate)}` },
        t.arretsSupplementaires && { libelle: "Arrêt supplémentaire dans Netanya", valeur: `+${shek(t.arretsSupplementaires.netanya)}` },
        t.arretsSupplementaires && { libelle: "Arrêt supplémentaire sur la route", valeur: `+${shek(t.arretsSupplementaires.surLaRoute)}` },
      ].filter(Boolean),
      notes: ["Péages et stationnement annoncés au client. Aucun service pendant Chabbat et les fêtes."],
    },
    ...conditionsCoursier(t),
  ];
  return { id: "coursier-transport", titre: "Coursier, livraison et transport", sousTitre: "Grille tarifaire · Netanya et tout Israël", activite: "coursier", sections };
}

export function grilleRestaurants(tarifs, t) {
  const A = tarifs.A, B = tarifs.B;
  const m = t.menuEnLigne || {};
  const km = (x) => grilleKm(x).map((k) => ({ libelle: k.de ? `De ${k.de} à ${k.a} km` : `Jusqu'à ${k.a} km`, valeur: shek(k.prix) }));
  return {
    id: "restos", titre: "Restaurants partenaires", sousTitre: "Livraisons et menu en ligne", activite: "restos",
    sections: [
      {
        titre: "Formule A : livraison à la demande (prix par livraison)",
        lignes: [...km(A), { libelle: "Commande en plus dans la même tournée", valeur: shek(A.enPlus) }, { libelle: "Article très lourd", valeur: `+${shek(A.tresLourd)}` }],
        notes: ["Au-delà de 12 km : sur devis."],
      },
      {
        titre: "Formule B : créneau réservé (prix par livraison)",
        lignes: [...km(B), { libelle: "Commande en plus dans la même tournée", valeur: shek(B.enPlus) }, { libelle: "Article très lourd", valeur: `+${shek(B.tresLourd)}` }],
        notes: B.parHeure ? [`Minimum garanti ${shek(B.parHeure)} par heure de créneau ; les livraisons du créneau comptent dans ce minimum. En dehors des créneaux : prix de la formule A.`] : [],
      },
      {
        titre: "Page et menu en ligne",
        lignes: [
          m.offertsLancement != null && { libelle: `Offre de lancement (${m.offertsLancement} premiers restaurants)`, valeur: `création offerte, ${shek(m.prixLancement)} / mois pendant ${m.moisLancement} mois` },
          m.fraisCreation != null && { libelle: "Ensuite : création", valeur: shek(m.fraisCreation) },
          m.prixMensuel != null && { libelle: "Abonnement", valeur: `${shek(m.prixMensuel)} / mois` },
        ].filter(Boolean),
        notes: ["Pas de commission. Les livraisons sont facturées à part."],
      },
      ...conditionsRestaurants({ minHeures: MIN_HEURES, palier: PALIER_VOLUME }),
    ],
  };
}

// club : presentationClub(réglages du Club Partenaires) ; absent = pas de section
export function grillePros(g, club = null) {
  const ligne = (nom, x) => ({ libelle: nom, valeur: `${shek(x.creation)} de création + ${shek(x.mois)} / mois` });
  return {
    id: "pros", titre: "Professionnels partenaires", sousTitre: "Annuaire, page pro et espace Business", activite: "pros",
    sections: [
      { titre: "Formules", lignes: [{ libelle: "Référencement dans l'annuaire", valeur: "gratuit" }, ligne("Vitrine", g.vitrine), ligne("Business", g.business), ligne(`Pack Pro${g.packPro && g.packPro.contenu ? ` (${g.packPro.contenu})` : ""}`, g.packPro)], notes: g.engagementMois ? [`Engagement : ${g.engagementMois} mois.`] : [] },
      { titre: "Modules Business (en plus)", lignes: (g.modules || []).map((x) => ligne(x.nom, x)), notes: [] },
      { titre: "Options ponctuelles (avec toute formule)", lignes: (Array.isArray(g.extras) && g.extras.length ? g.extras : [{ nom: "Création de logo", creation: 290 }, { nom: "Logo + déclinaisons", creation: 490 }]).map((x) => ({ libelle: x.nom, valeur: `${shek(x.creation)}, une fois` })), notes: ["Pour les clients qui n'ont pas encore de logo ; le logo appartient au client une fois payé."] },
      ...conditionsPros(g),
      ...(club ? [{ titre: `${club.titre} (adhésion gratuite)`, lignes: club.lignes, notes: [club.accroche, club.validite, ...club.conditions] }] : []),
    ],
  };
}

// Catalogue tel que le site l'affiche : prestations publiees de la base (sinon celles du code), jamais un prix prive
export function prestationsAffichees(activite, enBase = [], depart = []) {
  const trier = (l) => [...l].sort((a, b) => (a.ordre ?? 999) - (b.ordre ?? 999) || String(a.nom).localeCompare(String(b.nom)));
  const base = (enBase || []).filter((p) => p.activite === activite && p.publiee === true && p.typePrix !== "prive");
  if (base.length) return trier(base);
  return trier((depart || []).filter((p) => p.activite === activite && p.publiee === true && p.typePrix !== "prive"));
}
// Conditions de réservation d'une activité (réglages Admin › Activités) : jours, horaires, acompte, délai
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
export function conditionsActivite(a) {
  if (!a) return [];
  const l = [];
  if (Array.isArray(a.jours) && a.jours.length) l.push({ libelle: "Jours", valeur: a.jours.map((j) => JOURS_COURTS[j]).join(", ") });
  if (a.debut && a.fin) l.push({ libelle: "Horaires", valeur: `${a.debut} – ${a.fin}` });
  if (a.acomptePourcent) l.push({ libelle: "Acompte à la réservation", valeur: `${a.acomptePourcent} %${a.acompteMin ? `, ${shek(a.acompteMin)} minimum` : ""}` });
  if (a.delaiAcompteHeures) l.push({ libelle: "Délai pour régler l'acompte", valeur: `${a.delaiAcompteHeures} h` });
  if (a.fabricationJours) l.push({ libelle: "Délai de fabrication", valeur: `${a.fabricationJours} jours` });
  if (a.ajustementPourcent) l.push({ libelle: "Ajustement appliqué à tous les prix", valeur: `${a.ajustementPourcent > 0 ? "+" : ""}${a.ajustementPourcent} % (déjà compris ci-dessus)` });
  return l;
}
export function grilleCatalogue(activite, nom, prestations, ajustementPourcent = 0, activiteReglages = null) {
  const parCat = new Map();
  for (const p of prestations) {
    const a = avecAjustement(p, ajustementPourcent);
    const cat = p.categorie || "Prestations";
    if (!parCat.has(cat)) parCat.set(cat, []);
    const duree = libelleDuree(a);
    // 3 déc. 2026 : pas de durée répétée (« Consultation initiale (30 min) (30 min) ») ; description et acompte propre
    const dejaDansNom = duree && a.nom.replace(/\s/g, "").includes(duree.replace(/\s/g, ""));
    const detail = [a.description, a.acomptePourcent ? `Acompte ${a.acomptePourcent} % à la réservation.` : ""].filter(Boolean).join(" ");
    parCat.get(cat).push({ libelle: `${a.nom}${duree && !dejaDansNom ? ` (${duree})` : ""}`, valeur: libellePrix(a), ...(detail ? { detail } : {}) });
  }
  const cond = conditionsActivite(activiteReglages);
  return { id: activite, titre: nom, sousTitre: "Tarifs et conditions", activite, sections: [...parCat.entries()].map(([titre, lignes]) => ({ titre, lignes, notes: [] })).concat(CONDITIONS_ACTIVITE[activite] || []).concat(cond.length ? [{ titre: "Conditions de réservation", lignes: cond, notes: ["Aucun service pendant Chabbat et les fêtes."] }] : []) };
}
// Version texte copiable d'une grille (pour ChatGPT, WhatsApp, notes) : mêmes données que le PDF
export function grilleTexte(g, date = "") {
  const l = [`REBECCA SERVICES — ${g.titre.toUpperCase()}`, `${g.sousTitre}${date ? ` · tarifs en vigueur au ${fr(date)}` : ""}`, ""];
  for (const s of g.sections) {
    if (!s.lignes.length && !s.notes.length) continue;
    l.push(`## ${s.titre}`);
    for (const x of s.lignes) { l.push(`- ${x.libelle} : ${x.valeur}`); if (x.detail) l.push(`  ${x.detail}`); }
    for (const n of s.notes) l.push(`  (${n})`);
    l.push("");
  }
  l.push("rebeccaservices.com · WhatsApp +972 54-738-0193");
  return l.join("\n").replace(/[\u202f\u00a0]/g, " ");
}

/* ---------- PDF d'une grille (plusieurs pages si besoin) ---------- */
// 3 déc. 2026 : plus de dernière page presque vide. Si la dernière page est remplie à moins d'un quart, on resserre
// les ESPACEMENTS (jamais la taille du texte, qui reste à 10,5 pt) pour tout faire tenir sur une page de moins.
export function miseEnPageGrille(g, date = "", k = 1) {
  const L = A4.largeur, H = A4.hauteur, m = 50;
  const pages = [];
  let el = [];
  let y = 0;
  const lh = 14 * k;
  const entete = (premiere) => {
    el.push({ t: "rect", x: 0, y: 0, w: L, h: premiere ? 110 : 50, fond: NOIR });
    el.push({ t: "texte", x: m, y: premiere ? 52 : 32, texte: "Rebecca Services", taille: premiere ? 24 : 14, gras: true, couleur: CREME });
    if (premiere) el.push({ t: "texte", x: m, y: 78, texte: `${g.titre} · ${g.sousTitre}`, taille: 10, couleur: ROSE });
    el.push({ t: "trait", x1: 0, y1: premiere ? 110 : 50, x2: L, y2: premiere ? 110 : 50, couleur: OR, epaisseur: 3 });
    y = premiere ? 145 : 80;
    if (premiere && date) { el.push({ t: "texte", x: m, y, texte: `Tarifs en vigueur au ${fr(date)}`, taille: 10, couleur: GRIS }); y += 24 * k; }
  };
  const pied = () => el.push({ t: "texte", x: L / 2, y: H - 30, texte: "rebeccaservices.com · WhatsApp +972 54-738-0193", taille: 9, couleur: OR, align: "centre" });
  const place = (h) => { if (y + h > H - 60) { pied(); pages.push(el); el = []; entete(false); } };
  entete(true);
  for (const s of g.sections) {
    if (!s.lignes.length && !s.notes.length) continue;
    place(50 * k);
    el.push({ t: "texte", x: m, y, texte: s.titre, taille: 13, gras: true, couleur: NOIR });
    y += 20 * k;
    for (const l of s.lignes) {
      const valeur = couper(l.valeur, 10.5, 200);
      const lib = couper(l.libelle, 10.5, L - 2 * m - 215);
      const h = lh * Math.max(valeur.length, lib.length) + 8 * k;
      place(h);
      lib.forEach((t, i) => el.push({ t: "texte", x: m, y: y + i * lh, texte: t, taille: 10.5, couleur: NOIR }));
      valeur.forEach((t, i) => el.push({ t: "texte", x: L - m, y: y + i * lh, texte: t, taille: 10.5, gras: true, couleur: NOIR, align: "droite" }));
      y += h;
      if (l.detail) for (const t of couper(l.detail, 9, L - 2 * m - 20)) { place(12); el.push({ t: "texte", x: m + 10, y: y - 4 * k, texte: t, taille: 9, couleur: GRIS }); y += 12; }
      el.push({ t: "trait", x1: m, y1: y - 6 * k, x2: L - m, y2: y - 6 * k, couleur: "#e3d6d2" });
    }
    for (const n of s.notes) for (const t of couper(n, 9.5, L - 2 * m)) { place(13); el.push({ t: "texte", x: m, y, texte: t, taille: 9.5, couleur: GRIS }); y += 13; }
    y += 16 * k;
  }
  pied();
  pages.push(el);
  const remplissage = pages.length > 1 ? (y - 80) / (H - 60 - 80) : 1;
  return { pages, remplissage };
}
export function grillePdf(g, date = "") {
  let choix = miseEnPageGrille(g, date, 1);
  if (choix.remplissage < 0.25) {
    for (const k of [0.92, 0.85, 0.78]) {
      const essai = miseEnPageGrille(g, date, k);
      if (essai.pages.length < choix.pages.length) { choix = essai; break; }
    }
  }
  return fabriquerPdfPages({ fond: CREME, pages: choix.pages, titre: `Rebecca Services - ${g.titre}` });
}

/* ---------- Mes documents ---------- */
export const TAILLE_MAX_OCTETS = 25 * 1024 * 1024; // 3 déc. 2026 : fichiers découpés en morceaux (voir stockageSupports.js)
export const TYPES_FICHIER = ["application/pdf", "image/jpeg", "image/png"];
export function erreurFichier(f) {
  if (!f) return "Choisis un fichier.";
  if (!TYPES_FICHIER.includes(f.type)) return "Seulement un PDF, un JPG ou un PNG.";
  if (f.size > TAILLE_MAX_OCTETS && !/^image\//.test(f.type)) return `Fichier trop lourd (${Math.round(f.size / 1048576)} Mo) : 25 Mo au plus par PDF. Exporte-le un peu plus léger (ChatGPT ou Canva le font).`;
  return "";
}
export const RUBRIQUES = [
  { v: "catalogues", l: "Mes catalogues de présentation", court: "Catalogues", texte: "Beaux visuels commerciaux classés par activité." },
  { v: "grilles", l: "Mes grilles tarifaires", court: "Grilles", texte: "Tarifs du site, conditions, suppléments et options." },
  { v: "livret", l: "Mon livret commercial", court: "Livret", texte: "Présentation complète, par chapitre ou en entier." },
  { v: "publicites", l: "Mes publicités et visuels", court: "Publicités", texte: "Instagram, Facebook, stories, WhatsApp, flyers et affiches, sans prix." },
  { v: "arguments", l: "Mes arguments et outils", court: "Arguments", texte: "Messages de prospection, relances, avantages, réponses aux objections." },
  { v: "archives", l: "Mes documents et archives", court: "Archives", texte: "Tous les documents, anciennes versions et éléments archivés." },
];
export const SECTIONS_CATALOGUES = ["Présentation générale de Rebecca Services", "Coursier, livraison et transport", "Restaurants et traiteurs partenaires", "Réseau de professionnels", "Boutiques et commerces partenaires", "Référencement gratuit", "Formules Vitrine, Business et Pack Pro", "Digital et applications", "Boutique Epoxy et créations", "Nails Prestige", "Prestige Hair", "Prestige Slim & Lift", "RegenX"];
export const FORMATS_PUBLICITE = ["Publications Instagram et Facebook", "Stories", "Visuels WhatsApp", "Flyers", "Affiches", "Visuels de prospection"];
// 3 déc. 2026 (13h04) : classement demandé par Rebecca
export const TYPES_ARGUMENT = ["Présentation", "Prospection", "Argumentaire", "Comparatif", "Objections", "Relances", "Remerciements", "Fidélisation", "Parrainage"];
export const CIBLES = [{ v: "", l: "Tous publics" }, { v: "restaurant", l: "Restaurants et traiteurs" }, { v: "pro", l: "Professionnels" }, { v: "boutique", l: "Boutiques" }, { v: "particulier", l: "Particuliers" }];
// Personnalisation d'un texte : {prenom}, {entreprise}, {activite} (laissés lisibles s'ils ne sont pas remplis)
export function personnaliser(texte, { prenom = "", entreprise = "", activite = "" } = {}) {
  return String(texte || "")
    .replace(/\{prenom\}/g, prenom.trim() || "[prénom]")
    .replace(/\{entreprise\}/g, entreprise.trim() || "[entreprise]")
    .replace(/\{activite\}/g, activite.trim() || "[activité]");
}
// Aperçu propre : coupé à la fin d'un mot, jamais au milieu
export function apercuTexte(texte, max = 120) {
  const t = String(texte || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const c = t.slice(0, max);
  const i = c.lastIndexOf(" ");
  return `${(i > max * 0.6 ? c.slice(0, i) : c).replace(/[\s,;:.!?-]+$/, "")}…`;
}
export const categoriesDefaut = () => ({ catalogues: [...SECTIONS_CATALOGUES], publicites: [...FORMATS_PUBLICITE], arguments: [...TYPES_ARGUMENT], livret: ["Livret complet", "Chapitres"], archives: ["Documents", "Anciennes versions"] });
// Archives : documents actifs, anciennes versions (remplacées), archivés, confidentiels — chacun une seule fois
export function classementArchives(l) {
  const g = [
    { categorie: "Anciennes versions", docs: l.filter((d) => d.archive && d.remplacePar) },
    { categorie: "Archivés", docs: l.filter((d) => d.archive && !d.remplacePar) },
    { categorie: "Confidentiels (moi seule)", docs: l.filter((d) => !d.archive && d.niveau === "interne") },
    { categorie: "Documents actifs", docs: l.filter((d) => !d.archive && d.niveau !== "interne") },
  ];
  return g.filter((x) => x.docs.length);
}
export function lireConfig(json) {
  let c = {};
  try { c = JSON.parse(json || "{}") || {}; } catch (x) { c = {}; }
  const d = categoriesDefaut();
  const cats = {};
  for (const r of Object.keys(d)) cats[r] = Array.isArray((c.categories || {})[r]) ? c.categories[r].map((x) => txt(x, 80)).filter(Boolean).slice(0, 60) : d[r];
  return { categories: cats, enCours: Array.isArray(c.enCours) ? c.enCours.slice(0, 20) : [] };
}
// Kit commercial déjà réalisé (projet Rebecca Services) : intégré au site, sans réimport (visuels sans prix)
const kit = (fichier, nom, activite, categorie, rubrique = "publicites") => ({ id: "kit_" + fichier.replace(/\W+/g, "_"), integre: true, nom, activite, rubrique, categorie, niveau: "public", statut: "finalise", type: "image/jpeg", url: `/brand/kit/${fichier}`, version: "2026-11-08", source: "kit" });
export const KIT_INTEGRE = [
  kit("00_publicite_generale.jpg", "Publicité générale Rebecca Services", "general", "Affiches"),
  kit("01_services_coursier.jpg", "Services coursier", "coursier", "Publications Instagram et Facebook"),
  kit("02_nails_prestige.jpg", "Nails Prestige", "nails", "Publications Instagram et Facebook"),
  kit("03_prestige_hair.jpg", "Prestige Hair", "hair", "Publications Instagram et Facebook"),
  kit("04_regenx.jpg", "RegenX", "regenx", "Publications Instagram et Facebook"),
  kit("05_prestige_slim_lift.jpg", "Prestige Slim & Lift", "slim", "Publications Instagram et Facebook"),
  kit("06_boutique_epoxy.jpg", "Boutique Epoxy", "epoxy", "Publications Instagram et Facebook"),
  kit("07_digital_applications.jpg", "Digital & Applications", "digital", "Publications Instagram et Facebook"),
  kit("08_affiche_services_coursier.jpg", "Affiche services coursier", "coursier", "Affiches"),
  kit("09_sur_la_route.jpg", "Sur la route", "coursier", "Visuels de prospection"),
  kit("10_mon_outil_de_travail.jpg", "Mon outil de travail", "coursier", "Visuels de prospection"),
  kit("11_direction_la_livraison.jpg", "Direction la livraison", "coursier", "Stories"),
  kit("12_planche_mes_journees.jpg", "Planche « Mes journées »", "general", "Visuels de prospection"),
  kit("13_affiche_complete.jpg", "Affiche complète", "general", "Affiches"),
  kit("14_affiche_et_scenes.jpg", "Affiche et scènes", "general", "Affiches"),
  kit("Rebecca-Services-affiche-avis-voiture.jpg", "Affiche « Votre avis » (voiture)", "general", "Flyers"),
  { ...kit("QR_restaurant_partenaire.png", "QR code restaurant partenaire", "restos", "Visuels de prospection"), type: "image/png" },
];
const CIBLES_V = ["", "restaurant", "pro", "boutique", "particulier"];
export function normaliserSupport(d) {
  const v = d || {};
  const niveau = v.niveau === "confidentiel" ? "interne" : v.niveau;
  return {
    id: txt(v.id, 60),
    nom: txt(v.nom, 100) || "Document",
    rubrique: RUBRIQUES.some((r) => r.v === v.rubrique) ? v.rubrique : (v.source === "grille" ? "grilles" : "archives"),
    categorie: txt(v.categorie, 80),
    activite: ACTIVITES_SUPPORTS.some((a) => a.v === v.activite) ? v.activite : "general",
    niveau: ["public", "commercial", "interne"].includes(niveau) ? niveau : "commercial",
    statut: v.statut === "brouillon" ? "brouillon" : "finalise",
    favori: v.favori === true,
    archive: v.archive === true,
    remplacePar: txt(v.remplacePar, 60),
    aussiDans: Array.isArray(v.aussiDans) ? v.aussiDans.filter((r) => RUBRIQUES.some((x) => x.v === r) && r !== v.rubrique).slice(0, 5) : [],
    cible: CIBLES_V.includes(v.cible) ? v.cible : "",
    prospectId: txt(v.prospectId, 30),
    prospectNom: txt(v.prospectNom, 80),
    version: /^\d{4}-\d{2}-\d{2}$/.test(v.version || "") ? v.version : "",
    numero: Math.max(1, Math.round(Number(v.numero) || 1)),
    versionDe: txt(v.versionDe, 60),
    ordre: Number.isFinite(Number(v.ordre)) ? Number(v.ordre) : 999,
    note: txt(v.note, 300),
    texte: txt(v.texte, 4000),
    type: TYPES_FICHIER.includes(v.type) || v.type === "text/plain" ? v.type : "application/pdf",
    octets: Number(v.octets) || 0,
    octetsMiniature: Number(v.octetsMiniature) || 0,
    morceaux: Math.max(0, Math.round(Number(v.morceaux) || 0)),
    hash: /^[0-9a-f]{64}$/.test(v.hash || "") ? v.hash : "",
    hashSource: /^[0-9a-f]{64}$/.test(v.hashSource || "") ? v.hashSource : "",
    stockage: ["firestore", "storage", "site"].includes(v.stockage) ? v.stockage : "firestore",
    url: typeof v.url === "string" && v.url.startsWith("/brand/") ? v.url : "",
    integre: v.integre === true,
    source: ["grille", "fichier", "kit", "texte", "catalogue"].includes(v.source) ? v.source : "fichier",
    donnees: typeof v.donnees === "string" ? v.donnees : "",
    creeLeMs: Number(v.creeLeMs) || 0,
  };
}
export const libelleNiveau = (v) => ({ public: "Public (sans prix)", commercial: "Commercial (client)", interne: "Interne (moi seule)" })[v] || "Commercial (client)";
export const NIVEAUX_V2 = [{ v: "public", l: "Public (sans prix)" }, { v: "commercial", l: "Commercial (client)" }, { v: "interne", l: "Interne (moi seule)" }];
const sansAccent = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const typeDoc = (d) => (d.source === "texte" ? "texte" : d.type === "application/pdf" ? "pdf" : "image");
// Recherche et filtres : rubrique, activité, type, mois, texte, favoris ; archives seulement dans la rubrique Archives
export function filtrerSupports(l, { rubrique = "", activite = "", type = "", mois = "", texte = "", favoris = false, prospect = "", niveau = "", cible = "" } = {}) {
  const q = sansAccent(texte).trim();
  return (l || [])
    .filter((d) => (rubrique === "archives" ? true : !d.archive) && (!rubrique || rubrique === "archives" || d.rubrique === rubrique || (d.aussiDans || []).includes(rubrique)))
    .filter((d) => !cible || !d.cible || d.cible === cible)
    .filter((d) => (!activite || d.activite === activite) && (!type || typeDoc(d) === type) && (!mois || (d.version || "").startsWith(mois)))
    .filter((d) => (!favoris || d.favori) && (!prospect || d.prospectId === prospect) && (!niveau || d.niveau === niveau))
    .filter((d) => !q || sansAccent(`${d.nom} ${d.categorie} ${d.note} ${d.texte}`).includes(q))
    .sort((a, b) => (b.favori - a.favori) || (a.ordre - b.ordre) || (b.version || "").localeCompare(a.version || "") || b.creeLeMs - a.creeLeMs);
}
export function parCategorie(l, categories = []) {
  const ordre = [...categories, ""];
  const groupes = new Map(ordre.map((c) => [c, []]));
  for (const d of l) { const c = categories.includes(d.categorie) ? d.categorie : ""; groupes.get(c).push(d); }
  return [...groupes.entries()].filter(([, docs]) => docs.length).map(([categorie, docs]) => ({ categorie: categorie || "Autres", docs }));
}
// Remplacer par une nouvelle version : l'ancienne est archivée (gardée), la nouvelle reprend rubrique, catégorie, favori
export function nouvelleVersion(ancien, champs, quandMs = Date.now()) {
  return { ...ancien, ...champs, id: champs.id, numero: (ancien.numero || 1) + 1, versionDe: ancien.versionDe || ancien.id, archive: false, creeLeMs: quandMs };
}
// Regroupe par activité (ancienne présentation, gardée pour compatibilité)
export function parActivite(l) {
  return ACTIVITES_SUPPORTS.map((a) => ({ activite: a, docs: l.filter((d) => d.activite === a.v) })).filter((x) => x.docs.length);
}
// Octets <-> texte base64 (sans bibliothèque)
export function enBase64(octets) {
  let s = "";
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode.apply(null, octets.subarray(i, i + 0x8000));
  return typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64");
}
export function depuisBase64(b64) {
  const s = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return o;
}

// Classement automatique à l'import, d'après le nom du fichier (3 déc. 2026) : Rebecca peut tout sélectionner d'un coup.
// Décisions du 3 déc. (13h07) : Epoxy, Boutiques de vêtements et Argumentaire INTERNE = à intégrer (finalisés) ;
// Beauté, Digital, Transport, Comparatif = à corriger (brouillons) ; Restaurants, Boutiques & Commerces, Réseau = nouveaux
// visuels à venir (brouillons). Tout ce qui contient « INTERNE » ou « confidentiel » est interne (Rebecca seule).
const REGLES_IMPORT = [
  [/interne|confidentiel/, { rubrique: "arguments", categorie: "Argumentaire", niveau: "interne", statut: "finalise" }],
  [/plan-terrain|objection|prospection/, { rubrique: "arguments", categorie: "Argumentaire", niveau: "interne", statut: "finalise" }],
  [/argumentaire|messages?-par-metier/, { rubrique: "arguments", categorie: "Argumentaire", niveau: "interne", statut: "finalise" }],
  [/comparatif/, { rubrique: "catalogues", categorie: "Formules Vitrine, Business et Pack Pro", activite: "pros", statut: "brouillon", note: "À corriger avant validation (engagements, cohérence avec la grille)." }],
  [/grille.*ramassage/, { rubrique: "grilles", activite: "ramassage", archive: true, remplacePar: "grille-du-site", note: "Ancienne grille fixe (2 déc.) : la grille à jour est générée par le site, avec les prix actifs." }],
  [/grille.*(transport|livraison|services)/, { rubrique: "grilles", activite: "coursier", archive: true, remplacePar: "grille-du-site", note: "Ancienne grille fixe (2 déc.) : la grille à jour est générée par le site, avec les prix actifs." }],
  [/grille.*restaurant/, { rubrique: "grilles", activite: "restos", archive: true, remplacePar: "grille-du-site", note: "Ancienne grille fixe (2 déc.) : la grille à jour est générée par le site, avec les prix actifs." }],
  [/grille.*pros?\b/, { rubrique: "grilles", activite: "pros", archive: true, remplacePar: "grille-du-site", note: "Ancienne grille fixe (2 déc.) : la grille à jour est générée par le site, avec les prix actifs." }],
  [/grille/, { rubrique: "grilles", archive: true, remplacePar: "grille-du-site", note: "Ancienne grille fixe (2 déc.) : la grille à jour est générée par le site, avec les prix actifs." }],
  [/epoxy/, { rubrique: "catalogues", categorie: "Boutique Epoxy et créations", activite: "epoxy", statut: "finalise" }],
  [/vetements|accessoires/, { rubrique: "catalogues", categorie: "Boutiques et commerces partenaires", activite: "pros", statut: "finalise" }],
  [/boutiques?-commerces?/, { rubrique: "catalogues", categorie: "Boutiques et commerces partenaires", activite: "pros", statut: "brouillon", note: "Contenu gardé ; nouveaux visuels à venir (ChatGPT)." }],
  [/restaurant|traiteur/, { rubrique: "catalogues", categorie: "Restaurants et traiteurs partenaires", activite: "restos", statut: "brouillon", note: "Contenu gardé ; nouvelle couverture restauration à venir (ChatGPT)." }],
  [/reseau|professionnels/, { rubrique: "catalogues", categorie: "Réseau de professionnels", activite: "pros", statut: "brouillon", note: "Contenu gardé ; couverture à différencier du Digital (ChatGPT)." }],
  [/beaute|bien-etre|nails|hair|regenx|slim/, { rubrique: "catalogues", categorie: "Beauté & Bien-être", activite: "general", statut: "brouillon", note: "À corriger : acompte mariée 40 %, tarif RegenX communiqué après diagnostic." }],
  [/digital|application/, { rubrique: "catalogues", categorie: "Digital et applications", activite: "digital", statut: "brouillon", note: "À corriger : maintenance mensuelle sans engagement, arrêt à tout moment." }],
  [/transport|livraison/, { rubrique: "catalogues", categorie: "Coursier, livraison et transport", activite: "coursier", statut: "brouillon", note: "À corriger : longue distance (montant calculé), moyens de paiement complets." }],
  [/catalogue-general|presentation-generale/, { rubrique: "catalogues", categorie: "Présentation générale de Rebecca Services", activite: "general" }],
  [/publicite|affiche|visuel|story|post|flyer/, { rubrique: "publicites", niveau: "public" }],
];
export function classerImport(nomFichier) {
  const n = String(nomFichier || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/^[0-9a-f]{8}-/, "");
  const r = REGLES_IMPORT.find(([re]) => re.test(n));
  const nom = String(nomFichier || "").replace(/\.[a-z0-9]+$/i, "").replace(/^[0-9a-f]{8}-/i, "").replace(/^Rebecca-Services-/i, "").replace(/[-_]+/g, " ").trim();
  return { nom, ...(r ? r[1] : {}) };
}
