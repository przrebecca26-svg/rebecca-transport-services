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
export const libelleNiveau = (v) => (NIVEAUX.find((n) => n.v === v) || NIVEAUX[1]).l;

/* ---------- Grilles à partir des vrais tarifs ---------- */
// Une grille = { id, titre, sousTitre, activite, sections: [{ titre, lignes: [{ libelle, valeur }], notes: [] }] }
const paliersEnLignes = (paliers) => (paliers || []).map((p) => ({ libelle: `Jusqu'à ${p.kmMax} km`, valeur: shek(p.prix) }));

export function grilleCoursierTransport(t) {
  const zones = Object.values(t.zones || {}).filter((z) => z && z.grilleB);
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
  ];
  return { id: "coursier-transport", titre: "Coursier, livraison et transport", sousTitre: "Grille tarifaire · Netanya et toute Israël", activite: "coursier", sections };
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
    ],
  };
}

export function grillePros(g) {
  const ligne = (nom, x) => ({ libelle: nom, valeur: `${shek(x.creation)} de création + ${shek(x.mois)} / mois` });
  return {
    id: "pros", titre: "Professionnels partenaires", sousTitre: "Annuaire, page pro et espace Business", activite: "pros",
    sections: [
      { titre: "Formules", lignes: [{ libelle: "Référencement dans l'annuaire", valeur: "gratuit" }, ligne("Vitrine", g.vitrine), ligne("Business", g.business), ligne(`Pack Pro${g.packPro && g.packPro.contenu ? ` (${g.packPro.contenu})` : ""}`, g.packPro)], notes: g.engagementMois ? [`Engagement : ${g.engagementMois} mois.`] : [] },
      { titre: "Modules Business (en plus)", lignes: (g.modules || []).map((x) => ligne(x.nom, x)), notes: [] },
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
    parCat.get(cat).push({ libelle: `${a.nom}${duree ? ` (${duree})` : ""}`, valeur: libellePrix(a) });
  }
  const cond = conditionsActivite(activiteReglages);
  return { id: activite, titre: nom, sousTitre: "Tarifs", activite, sections: [...parCat.entries()].map(([titre, lignes]) => ({ titre, lignes, notes: [] })).concat(cond.length ? [{ titre: "Conditions de réservation", lignes: cond, notes: ["Aucun service pendant Chabbat et les fêtes."] }] : []) };
}
// Version texte copiable d'une grille (pour ChatGPT, WhatsApp, notes) : mêmes données que le PDF
export function grilleTexte(g, date = "") {
  const l = [`REBECCA SERVICES — ${g.titre.toUpperCase()}`, `${g.sousTitre}${date ? ` · tarifs en vigueur au ${fr(date)}` : ""}`, ""];
  for (const s of g.sections) {
    if (!s.lignes.length && !s.notes.length) continue;
    l.push(`## ${s.titre}`);
    for (const x of s.lignes) l.push(`- ${x.libelle} : ${x.valeur}`);
    for (const n of s.notes) l.push(`  (${n})`);
    l.push("");
  }
  l.push("rebeccaservices.com · WhatsApp +972 54-738-0193");
  return l.join("\n").replace(/[\u202f\u00a0]/g, " ");
}

/* ---------- PDF d'une grille (plusieurs pages si besoin) ---------- */
export function grillePdf(g, date = "") {
  const L = A4.largeur, H = A4.hauteur, m = 50;
  const pages = [];
  let el = [];
  let y = 0;
  const entete = (premiere) => {
    el.push({ t: "rect", x: 0, y: 0, w: L, h: premiere ? 110 : 50, fond: NOIR });
    el.push({ t: "texte", x: m, y: premiere ? 52 : 32, texte: "Rebecca Services", taille: premiere ? 24 : 14, gras: true, couleur: CREME });
    if (premiere) el.push({ t: "texte", x: m, y: 78, texte: `${g.titre} · ${g.sousTitre}`, taille: 10, couleur: ROSE });
    el.push({ t: "trait", x1: 0, y1: premiere ? 110 : 50, x2: L, y2: premiere ? 110 : 50, couleur: OR, epaisseur: 3 });
    y = premiere ? 145 : 80;
    if (premiere && date) { el.push({ t: "texte", x: m, y, texte: `Tarifs en vigueur au ${fr(date)}`, taille: 10, couleur: GRIS }); y += 24; }
  };
  const pied = () => el.push({ t: "texte", x: L / 2, y: H - 30, texte: "rebeccaservices.com · WhatsApp +972 54-738-0193", taille: 9, couleur: OR, align: "centre" });
  const place = (h) => { if (y + h > H - 60) { pied(); pages.push(el); el = []; entete(false); } };
  entete(true);
  for (const s of g.sections) {
    if (!s.lignes.length && !s.notes.length) continue;
    place(50);
    el.push({ t: "texte", x: m, y, texte: s.titre, taille: 13, gras: true, couleur: NOIR });
    y += 20;
    for (const l of s.lignes) {
      const valeur = couper(l.valeur, 10.5, 200);
      const lib = couper(l.libelle, 10.5, L - 2 * m - 215);
      const h = 14 * Math.max(valeur.length, lib.length) + 8;
      place(h);
      lib.forEach((t, i) => el.push({ t: "texte", x: m, y: y + i * 14, texte: t, taille: 10.5, couleur: NOIR }));
      valeur.forEach((t, i) => el.push({ t: "texte", x: L - m, y: y + i * 14, texte: t, taille: 10.5, gras: true, couleur: NOIR, align: "droite" }));
      y += h;
      el.push({ t: "trait", x1: m, y1: y - 6, x2: L - m, y2: y - 6, couleur: "#e3d6d2" });
    }
    for (const n of s.notes) for (const t of couper(n, 9.5, L - 2 * m)) { place(14); el.push({ t: "texte", x: m, y, texte: t, taille: 9.5, couleur: GRIS }); y += 13; }
    y += 16;
  }
  pied();
  pages.push(el);
  return fabriquerPdfPages({ fond: CREME, pages, titre: `Rebecca Services - ${g.titre}` });
}

/* ---------- Mes documents ---------- */
export const TAILLE_MAX_OCTETS = 700000; // un document Firestore fait 1 Mo au plus (texte base64 compris)
export const TYPES_FICHIER = ["application/pdf", "image/jpeg", "image/png"];
export function erreurFichier(f) {
  if (!f) return "Choisis un fichier.";
  if (!TYPES_FICHIER.includes(f.type)) return "Seulement un PDF, un JPG ou un PNG.";
  if (f.size > TAILLE_MAX_OCTETS) return `Fichier trop lourd (${Math.round(f.size / 1024)} Ko) : 700 Ko au plus. Pour un gros PDF, envoie-le en plusieurs parties ou ses pages en JPG.`;
  return "";
}
export function normaliserSupport(d) {
  const v = d || {};
  return {
    id: txt(v.id, 40),
    nom: txt(v.nom, 100) || "Document",
    activite: ACTIVITES_SUPPORTS.some((a) => a.v === v.activite) ? v.activite : "general",
    niveau: NIVEAUX.some((n) => n.v === v.niveau) ? v.niveau : "commercial",
    prospectId: txt(v.prospectId, 30),
    prospectNom: txt(v.prospectNom, 80),
    version: /^\d{4}-\d{2}-\d{2}$/.test(v.version || "") ? v.version : "",
    note: txt(v.note, 300),
    type: TYPES_FICHIER.includes(v.type) ? v.type : "application/pdf",
    octets: Number(v.octets) || 0,
    source: v.source === "grille" ? "grille" : "fichier",
    donnees: typeof v.donnees === "string" ? v.donnees : "",
    creeLeMs: Number(v.creeLeMs) || 0,
  };
}
export function filtrerSupports(l, { activite = "", niveau = "", prospect = "" } = {}) {
  return (l || [])
    .filter((d) => (!activite || d.activite === activite) && (!niveau || d.niveau === niveau) && (!prospect || d.prospectId === prospect))
    .sort((a, b) => (b.version || "").localeCompare(a.version || "") || b.creeLeMs - a.creeLeMs);
}
// Regroupe par activité (ordre de la liste des activités) ; dans chaque activité, les versions d'un même nom se suivent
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
