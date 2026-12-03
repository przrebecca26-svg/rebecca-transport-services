import { SITE } from "../site.js";
import { kmEntre, MIN_PAR_KM } from "./coursesGroupees.js";
// COURSIERS PARTENAIRES - Rebecca Services (validé par Rebecca le 18 nov. 2026)
// Règles :
//  - un coursier partenaire ne fait QUE des livraisons et des courses (jamais transport de personnes,
//    jamais Beauté, Epoxy, Digital, ni les finances de Rebecca) ;
//  - commission 15 % (minimum 3 ₪) sur toutes ses courses, espèces comprises ;
//    8 % (minimum 2 ₪) quand c'est lui qui a apporté le commerçant et que Rebecca l'a validé ;
//  - la commission est FIGÉE au moment de l'attribution (jamais rétroactive) ;
//  - pourboires : 100 % pour le coursier ;
//  - paiements Revolut / Bit / PayPal / carte : encaissés par Rebecca, reversés en fin de mois ;
//  - espèces : gardées par le coursier, leur commission est déduite de son compte ;
//  - fin du mois : solde positif -> Rebecca reverse ; solde négatif -> le coursier paie Rebecca ;
//  - dette au-delà du plafond (150 ₪ par défaut) : plus de nouvelles courses ;
//  - photo de preuve de livraison obligatoire pour terminer une course ;
//  - aucune retenue automatique en cas de litige (Rebecca décide au cas par cas) ;
//  - 19 nov. 2026 : chaque coursier a SON sac isotherme (photo à l'inscription), Rebecca n'en fournit pas et ne
//    demande pas de caution ; retenue à la source seulement si Rebecca en règle une pour lui (taux par coursier,
//    0 % par défaut ou avec une exonération (אישור ניכוי במקור) envoyée dans ses documents).

export const SERVICES_PARTENAIRE = ["livraison", "courses"];

export const COMMISSION_DEFAUT = {
  normale: { taux: 15, minimum: 3 },
  commercant: { taux: 8, minimum: 2 },
  plafondDette: 150,
};

export const MOYENS = [
  { id: "especes", label: "Espèces", parRebecca: false },
  { id: "bit", label: "Bit", parRebecca: true },
  { id: "revolut", label: "Revolut", parRebecca: true },
  { id: "paypal", label: "PayPal", parRebecca: true },
  { id: "carte", label: "Carte", parRebecca: true },
];
const MOYENS_OK = MOYENS.map((m) => m.id);
export const encaisseParRebecca = (moyen) => !!(MOYENS.find((m) => m.id === moyen) || {}).parRebecca;

const nombre = (v) => {
  if (v == null || String(v).trim() === "") return NaN;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
export const arrondi = (n) => Math.round(n * 100) / 100;

/* ---------- Réglages de commission (modifiables par Rebecca) ---------- */
export function reglagesCommission(r = {}) {
  const lire = (x, def, min, max) => {
    const n = nombre(x);
    return Number.isFinite(n) && n >= min && n <= max ? n : def;
  };
  const d = COMMISSION_DEFAUT;
  return {
    normale: { taux: lire(r.normale && r.normale.taux, d.normale.taux, 0, 50), minimum: lire(r.normale && r.normale.minimum, d.normale.minimum, 0, 100) },
    commercant: { taux: lire(r.commercant && r.commercant.taux, d.commercant.taux, 0, 50), minimum: lire(r.commercant && r.commercant.minimum, d.commercant.minimum, 0, 100) },
    plafondDette: lire(r.plafondDette, d.plafondDette, 0, 5000),
  };
}

/* ---------- Commission d'une course ---------- */
// prix = prix de la course (hors pourboire, hors montant des achats remboursés)
export function commissionCourse(prix, { commercantValide = false, reglages } = {}) {
  const r = reglagesCommission(reglages);
  const regle = commercantValide ? r.commercant : r.normale;
  const p = nombre(prix);
  if (!Number.isFinite(p) || p <= 0) return { taux: regle.taux, minimum: regle.minimum, montant: 0, type: commercantValide ? "commercant" : "normale" };
  const montant = Math.min(p, Math.max(regle.minimum, arrondi((p * regle.taux) / 100)));
  return { taux: regle.taux, minimum: regle.minimum, montant: arrondi(montant), type: commercantValide ? "commercant" : "normale" };
}

// À enregistrer sur la mission au moment où le coursier l'accepte : elle ne bougera plus ensuite
export function figerCommission(mission = {}, reglages) {
  const c = commissionCourse(mission.prix, { commercantValide: !!mission.commercantValide, reglages });
  return { ...c, figeeLe: new Date().toISOString() };
}

/* ---------- Une course terminée vue par le compte coursier ---------- */
// course : { prix, pourboire, moyen, commission: {montant}, date: "AAAA-MM-JJ", statut }
export function ligneCourse(c = {}) {
  const prix = Math.max(0, nombre(c.prix) || 0);
  const pourboire = Math.max(0, nombre(c.pourboire) || 0);
  const commission = c.commission && Number.isFinite(nombre(c.commission.montant)) ? nombre(c.commission.montant) : commissionCourse(prix).montant;
  const parRebecca = encaisseParRebecca(c.moyen);
  return {
    prix,
    pourboire,
    commission: arrondi(commission),
    parRebecca,
    // ce que Rebecca doit au coursier pour cette course (avant commission)
    aReverser: parRebecca ? arrondi(prix + pourboire) : 0,
    // ce que le coursier a gardé en main
    gardeEnMain: parRebecca ? 0 : arrondi(prix + pourboire),
  };
}

const estTerminee = (c) => c && c.statut === "terminee";
const dansPeriode = (date, debut, fin) => typeof date === "string" && date.slice(0, 10) >= debut && date.slice(0, 10) <= fin;

/* ---------- Compte du coursier sur une période ---------- */
// reglements : versements déjà faits { date, sens: "vers_coursier" | "vers_rebecca", montant }
export function compteCoursier({ courses = [], reglements = [], debut, fin }) {
  const liste = courses.filter((c) => estTerminee(c) && dansPeriode(c.date, debut, fin)).map((c) => ({ id: c.id, date: c.date, heure: c.heure || "", lieu: c.lieu || "", moyen: c.moyen, ...ligneCourse(c) }));
  const somme = (k) => arrondi(liste.reduce((s, l) => s + l[k], 0));
  const regles = reglements.filter((r) => dansPeriode(r.date, debut, fin));
  const versesAuCoursier = arrondi(regles.filter((r) => r.sens === "vers_coursier").reduce((s, r) => s + (nombre(r.montant) || 0), 0));
  const payesParCoursier = arrondi(regles.filter((r) => r.sens === "vers_rebecca").reduce((s, r) => s + (nombre(r.montant) || 0), 0));
  // 3 déc. 2026 : retenues validées par Rebecca après un incident (jamais automatiques) et remboursements au coursier
  const retenues = arrondi(regles.filter((r) => r.sens === "retenue").reduce((s, r) => s + (nombre(r.montant) || 0), 0));
  const remboursements = arrondi(regles.filter((r) => r.sens === "remboursement").reduce((s, r) => s + (nombre(r.montant) || 0), 0));
  const aReverser = somme("aReverser");
  const commissions = somme("commission");
  const solde = arrondi(aReverser - commissions - versesAuCoursier + payesParCoursier - retenues + remboursements);
  return {
    nombre: liste.length,
    chiffre: somme("prix"),
    pourboires: somme("pourboire"),
    encaisseParRebecca: aReverser,
    gardeEnMain: somme("gardeEnMain"),
    commissions,
    versesAuCoursier,
    payesParCoursier,
    retenues,
    remboursements,
    solde, // > 0 : Rebecca doit au coursier ; < 0 : le coursier doit à Rebecca
    gainNet: arrondi(somme("prix") + somme("pourboire") - commissions),
    lignes: liste,
  };
}

/* ---------- Périodes ---------- */
const jour = (d) => d.toISOString().slice(0, 10);
export function bornesMois(aaaaMm) {
  const [a, m] = aaaaMm.split("-").map(Number);
  const fin = new Date(Date.UTC(a, m, 0));
  return { debut: `${aaaaMm}-01`, fin: jour(fin) };
}
// Semaine israélienne : du dimanche au samedi
export function bornesSemaine(dateIso) {
  const d = new Date(dateIso.slice(0, 10) + "T12:00:00Z");
  const debut = new Date(d);
  debut.setUTCDate(d.getUTCDate() - d.getUTCDay());
  const fin = new Date(debut);
  fin.setUTCDate(debut.getUTCDate() + 6);
  return { debut: jour(debut), fin: jour(fin) };
}

/* ---------- Bilan de fin de mois et blocage ---------- */
// Le solde à prendre en compte est le solde cumulé (tout ce qui n'a pas encore été réglé)
export function bilanFinDeMois(compte) {
  const s = arrondi(compte.solde);
  if (s > 0) return { sens: "vers_coursier", montant: s, texte: `Rebecca te reverse ${s} ₪.` };
  if (s < 0) return { sens: "vers_rebecca", montant: -s, texte: `Tu dois ${-s} ₪ à Rebecca Services (commissions sur tes courses payées en espèces).` };
  return { sens: "aucun", montant: 0, texte: "Rien à régler ce mois-ci." };
}

export function estBloque(soldeCumule, reglages) {
  const r = reglagesCommission(reglages);
  return arrondi(soldeCumule) < -r.plafondDette;
}

export function messageReleve({ nom = "", periode = "", compte }) {
  const b = bilanFinDeMois(compte);
  return [
    `Bonjour ${nom}, voici ton relevé Rebecca Services ${periode} :`,
    `• Courses : ${compte.nombre} (${compte.chiffre} ₪)`,
    `• Pourboires : ${compte.pourboires} ₪ (100 % pour toi)`,
    `• Encaissé par Rebecca (Bit, Revolut, PayPal, carte) : ${compte.encaisseParRebecca} ₪`,
    `• Gardé en espèces : ${compte.gardeEnMain} ₪`,
    `• Commissions : ${compte.commissions} ₪`,
    ...(compte.retenues > 0 ? [`• Retenues validées après incident : ${compte.retenues} ₪`] : []),
    ...(compte.remboursements > 0 ? [`• Remboursements : ${compte.remboursements} ₪`] : []),
    ...(compte.retenue > 0 ? [`• Retenue à la source (${compte.tauxRetenue} %) : ${compte.retenue} ₪ (versée aux impôts pour toi)`] : []),
    b.texte,
    "Merci pour ton travail !",
  ].join("\n");
}

/* ---------- Candidature et validation ---------- */
export const VEHICULES = [
  { id: "voiture", label: "Voiture" },
  { id: "scooter", label: "Scooter / moto" },
  { id: "velo", label: "Vélo électrique" },
];

// Pas de top-case pour la voiture (cahier ChatGPT validé)
export function documentsRequis(vehicule) {
  const base = [
    { id: "identite", label: "Teoudat zehout (pièce d'identité)" },
    { id: "osek", label: "Attestation osek (patour ou mourché)" },
  ];
  // 19 nov. 2026 : sac isotherme personnel obligatoire pour tous (pas de sac prêté, pas de caution)
  base.push({ id: "sac", label: "Photo de ton sac isotherme (le tien, pas un sac Wolt)" });
  if (vehicule === "voiture") return [...base, { id: "permis", label: "Permis de conduire" }, { id: "rishayon", label: "Carte grise (rishayon rekhev)" }, { id: "assurance", label: "Assurance du véhicule" }];
  if (vehicule === "scooter") return [...base, { id: "permis", label: "Permis moto / scooter" }, { id: "rishayon", label: "Carte grise (rishayon rekhev)" }, { id: "assurance", label: "Assurance du véhicule" }, { id: "topcase", label: "Photo du top-case" }];
  if (vehicule === "velo") return [...base, { id: "photoVelo", label: "Photo du vélo électrique" }];
  // pied : seulement la pièce d identité et l osek
  return base;
}

// Documents facultatifs (19 nov. 2026) : exonération de retenue à la source, si le coursier en a une
export const DOCUMENTS_FACULTATIFS = [{ id: "retenue", label: "Exonération de retenue à la source (אישור ניכוי במקור), si tu en as une", facultatif: true }];

export const STATUTS_CANDIDATURE = {
  brouillon: { label: "Brouillon", suivants: ["soumis"] },
  soumis: { label: "Envoyée", suivants: ["en_verification", "refuse"] },
  en_verification: { label: "En vérification", suivants: ["complement_demande", "approuve", "refuse"] },
  complement_demande: { label: "Complément demandé", suivants: ["soumis", "refuse"] },
  approuve: { label: "Approuvé", suivants: ["suspendu"] },
  refuse: { label: "Refusé", suivants: [] },
  suspendu: { label: "Suspendu", suivants: ["approuve", "refuse"] },
};
export const peutPasser = (de, vers) => !!(STATUTS_CANDIDATURE[de] && STATUTS_CANDIDATURE[de].suivants.includes(vers));

// Décision datée de Rebecca, ajoutée à l'historique de la candidature
export function decision(candidature, vers, motif = "") {
  const de = candidature.statut || "brouillon";
  if (!peutPasser(de, vers)) return { erreur: `Impossible de passer de « ${(STATUTS_CANDIDATURE[de] || {}).label || de} » à « ${(STATUTS_CANDIDATURE[vers] || {}).label || vers} ».` };
  if ((vers === "complement_demande" || vers === "refuse" || vers === "suspendu") && String(motif).trim().length < 3) return { erreur: "Indique le motif (il sera visible par le coursier)." };
  const ligne = { de, vers, motif: String(motif).trim().slice(0, 300), le: new Date().toISOString() };
  return { erreur: "", statut: vers, historique: [...(candidature.historique || []), ligne] };
}

const TEL = /^0\d{8,9}$/;
export function erreursCandidature(c = {}) {
  const e = {};
  if (String(c.nom || "").trim().length < 2) e.nom = "Indique ton nom complet.";
  if (!TEL.test(String(c.telephone || "").replace(/[\s.-]/g, ""))) e.telephone = "Numéro israélien (ex. 054 123 4567).";
  if (!["patour", "mourche"].includes(c.osek)) e.osek = "Choisis ton type d'osek.";
  if (!VEHICULES.some((v) => v.id === c.vehicule)) e.vehicule = "Choisis ton véhicule.";
  if (!String(c.paiement || "").trim()) e.paiement = "Indique où te verser l'argent (Bit, PayBox ou compte bancaire).";
  const docs = c.documents || {};
  const manquants = documentsRequis(c.vehicule).filter((d) => !docs[d.id]);
  if (c.vehicule && manquants.length) e.documents = "Il manque : " + manquants.map((d) => d.label).join(", ") + ".";
  if (c.engagement !== true) e.engagement = "Tu dois accepter le règlement des coursiers.";
  return e;
}

/* ---------- Missions ---------- */
// Une mission n'est proposée qu'aux coursiers approuvés, non bloqués, et seulement pour livraison / courses
export function peutRecevoir({ fiche, mission, soldeCumule = 0, reglages }) {
  if (!fiche || fiche.statut !== "approuve") return { ok: false, raison: "Compte pas encore approuvé." };
  if (!SERVICES_PARTENAIRE.includes(mission && mission.service)) return { ok: false, raison: "Les coursiers partenaires font seulement les livraisons et les courses." };
  if (estBloque(soldeCumule, reglages)) return { ok: false, raison: "Règle d'abord ce que tu dois à Rebecca Services pour recevoir de nouvelles courses." };
  if (fiche.disponible !== true) return { ok: false, raison: "Tu es indisponible." };
  return { ok: true, raison: "" };
}

// Le premier qui accepte prend la course (vérifié dans une transaction Firestore)
export function accepter(mission, uid, reglages) {
  if (!mission || mission.statut !== "proposee") return { erreur: "Cette course a déjà été prise." };
  if (!(mission.proposeeA || []).includes(uid)) return { erreur: "Cette course ne t'a pas été proposée." };
  return { erreur: "", maj: { statut: "acceptee", coursier: uid, commission: figerCommission(mission, reglages), accepteeLe: new Date().toISOString() } };
}

// Photo de preuve obligatoire (image base64 < 750 Ko, faute de Firebase Storage)
export function terminer(mission, { photo, pourboire = 0, moyen } = {}) {
  if (!mission || mission.statut !== "acceptee") return { erreur: "Course non acceptée." };
  if (typeof photo !== "string" || !photo.startsWith("data:image/")) return { erreur: "Ajoute la photo de preuve de livraison." };
  if (photo.length > 750000) return { erreur: "Photo trop lourde, reprends-la." };
  if (!MOYENS_OK.includes(moyen)) return { erreur: "Indique comment le client a payé." };
  const p = nombre(pourboire);
  if (!Number.isFinite(p) || p < 0 || p > 1000) return { erreur: "Pourboire invalide." };
  return { erreur: "", maj: { statut: "terminee", photoPreuve: photo, pourboire: arrondi(p), moyen, termineeLe: new Date().toISOString() } };
}

/* ---------- Tableau de bord d'un coursier (18 nov. 2026, 12h27) ----------
   Le même tableau pour le coursier et pour Rebecca (qui clique sur un coursier) :
   chaque course avec son prix, son moyen de paiement, sa part et celle de Rebecca ;
   ce qu'il a déjà en main (espèces), ce que Rebecca a encaissé pour lui, ce qui reste à lui payer. */
// Retenue à la source sur ce que Rebecca verse au coursier (19 nov. 2026) : taux propre à chaque coursier,
// 0 % par défaut ; base = ce que Rebecca a encaissé pour lui moins ses commissions (jamais négatif).
export function retenueCoursier(c, taux = 0) {
  const t = Number(taux);
  if (!Number.isFinite(t) || t <= 0 || t > 50) return { taux: 0, base: 0, montant: 0 };
  const base = Math.max(0, arrondi(c.encaisseParRebecca - c.commissions));
  return { taux: t, base, montant: arrondi((base * t) / 100) };
}

export function tableauCoursier({ courses = [], reglements = [], debut, fin, tauxRetenue = 0 }) {
  const c0 = compteCoursier({ courses, reglements, debut, fin });
  const retenue = retenueCoursier(c0, tauxRetenue);
  const c = { ...c0, retenue: retenue.montant, tauxRetenue: retenue.taux, solde: arrondi(c0.solde - retenue.montant) };
  const lignes = c.lignes
    .map((l) => ({
      ...l,
      total: arrondi(l.prix + l.pourboire),
      partCoursier: arrondi(l.prix + l.pourboire - l.commission),
      partRebecca: l.commission,
      argent: l.parRebecca ? "Encaissé par Rebecca" : "Gardé en espèces",
      moyenLabel: (MOYENS.find((m) => m.id === l.moyen) || { label: "Non précisé" }).label,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const parMoyen = MOYENS.map((m) => {
    const ls = lignes.filter((l) => l.moyen === m.id);
    return { id: m.id, label: m.label, nombre: ls.length, montant: arrondi(ls.reduce((s, l) => s + l.total, 0)) };
  }).filter((m) => m.nombre > 0);
  const totalBrut = arrondi(c.chiffre + c.pourboires);
  // Pourcentages calculés sur le prix des courses seulement (les pourboires sont à part, 100 % coursier)
  const pct = (x) => (c.chiffre > 0 ? Math.round((x / c.chiffre) * 1000) / 10 : 0);
  const partCoursier = arrondi(totalBrut - c.commissions);
  const partCoursierCourses = arrondi(c.chiffre - c.commissions);
  return {
    ...c,
    lignes,
    parMoyen,
    totalBrut,
    partCoursier,
    partRebecca: c.commissions,
    partCoursierCourses,
    pctCoursier: pct(partCoursierCourses),
    pctRebecca: pct(c.commissions),
    // reste à payer : > 0 Rebecca doit au coursier, < 0 le coursier doit à Rebecca
    resteAPayer: c.solde,
    bilan: bilanFinDeMois(c),
  };
}

/* ---------- Étape 3 (18 nov. 2026) : missions des coursiers partenaires ----------
   Rebecca propose une course (livraison / courses) à un ou plusieurs coursiers : une « mission » est créée
   avec SEULEMENT ce qu'il faut pour la faire (jamais l'e-mail ni les notes de la cliente). La commission est
   calculée et figée à ce moment-là. Le premier qui accepte la prend. */
const adr = (a) => (a && typeof a === "object" ? { label: String(a.label || "").slice(0, 200), ...(typeof a.lat === "number" && typeof a.lon === "number" ? { lat: a.lat, lon: a.lon } : {}) } : null);
const DEPART_COURSES = { label: "Magasin (voir les détails)" };

export function missionDepuisDemande(d, { coursiers = [], reglages, commercantValide = false, achatsPayes = false } = {}) {
  if (!d || !SERVICES_PARTENAIRE.includes(d.service)) return { erreur: "Seules les livraisons et les courses peuvent être confiées à un coursier partenaire." };
  const prix = typeof d.prixFinal === "number" ? d.prixFinal : typeof d.prixEstime === "number" ? d.prixEstime : NaN;
  if (!Number.isFinite(prix) || prix <= 0) return { erreur: "Fixe d'abord le prix de la course." };
  const ids = [...new Set(coursiers)].filter(Boolean);
  if (!ids.length) return { erreur: "Choisis au moins un coursier." };
  const v = d.details || {};
  const livraison = d.service === "livraison";
  // 3 déc. 2026 (Rebecca) : Rebecca Services n'avance aucun argent au coursier, et le coursier n'avance rien non plus.
  // Une course où des achats sont à payer ne part chez un coursier que si le client les a déjà réglés.
  if (!livraison && v.typePrestation === "courses" && !achatsPayes) return { erreur: "Achats à payer : confirme d'abord que le client a déjà réglé ses achats (lien de paiement ou carte du client). Aucun argent n'est avancé au coursier." };
  const lignes = livraison
    ? [`${v.typeColis || "Colis"}${v.nbColis ? ` × ${v.nbColis}` : ""}`, ...[2, 3, 4, 5].filter((n) => v["arretL" + n] && v["arretL" + n].label).map((n) => `Livraison ${n} : ${v["arretL" + n].label}`)]
    : [`${v.typePrestation === "courses" ? "Faire les courses" : "Récupérer des achats payés"} · ${v.articles || "?"} article(s) · magasin : ${v.magasin || "?"}`, v.liste ? `Liste : ${v.liste}` : "", v.typePrestation === "courses" ? "Achats déjà payés par le client : tu n'avances aucun argent." : ""];
  if (v.infos) lignes.push(`Instructions : ${v.infos}`);
  if (v.urgence) lignes.push("URGENT");
  const commission = commissionCourse(prix, { commercantValide, reglages });
  return {
    erreur: "",
    mission: {
      demande: d.id,
      service: d.service,
      titre: d.serviceTitre || (livraison ? "Livraison" : "Courses et achats"),
      date: d.date || "",
      heure: d.heure || "",
      depart: adr(livraison ? v.recuperation : DEPART_COURSES),
      arrivee: adr(v.livraison),
      details: lignes.filter(Boolean).join("\n").slice(0, 1500),
      client: String(d.nom || "").split(" ")[0].slice(0, 40),
      telClient: String(d.telephone || "").slice(0, 30),
      destinataire: livraison ? String(v.destinataire || "").slice(0, 80) : "",
      telDestinataire: livraison ? String(v.telDestinataire || "").slice(0, 30) : "",
      prix: arrondi(prix),
      commercantValide: !!commercantValide,
      commission: { taux: commission.taux, minimum: commission.minimum, montant: commission.montant, type: commission.type },
      proposeeA: ids,
      statut: "proposee",
    },
  };
}

// Une mission terminée vue par le compte du coursier
export const courseDeMission = (m) => ({
  id: m.id,
  date: (m.date || "").slice(0, 10),
  heure: m.heure || "",
  lieu: String((m.depart && m.depart.label) || m.titre || "").split(",")[0].slice(0, 60),
  statut: m.statut === "terminee" ? "terminee" : m.statut,
  prix: m.prix,
  pourboire: m.pourboire || 0,
  moyen: m.moyen,
  commission: m.commission,
});

// Tout ce qui n'a pas encore été réglé (pour le blocage et le « reste à payer » cumulé)
export function soldeCumule(missions = [], reglements = []) {
  return compteCoursier({ courses: missions.map(courseDeMission), reglements, debut: "2000-01-01", fin: "2999-12-31" }).solde;
}

// Moyen du coursier -> moyen des paiements de Rebecca (mouvements)
const VERS_MOUVEMENT = { bit: "Bit", revolut: "Revolut", paypal: "PayPal", carte: "Carte bancaire", especes: "Espèces" };
export const moyenMouvement = (m) => VERS_MOUVEMENT[m] || "";

// Étapes d'une mission acceptée : partie -> récupérée -> livrée (terminer, avec photo)
export function etapeSuivante(m) {
  if (!m || m.statut !== "acceptee") return "";
  if (!m.partieLe) return "partie";
  if (!m.recupereeLe) return "recuperee";
  return "livree";
}

export function messageProposition(m, prenom = "") {
  return [
    `Bonjour ${prenom}, nouvelle course Rebecca Services 🛵`,
    `${m.titre} · ${m.date} ${m.heure}`,
    m.depart && m.depart.label ? `De : ${m.depart.label}` : "",
    m.arrivee && m.arrivee.label ? `À : ${m.arrivee.label}` : "",
    `Prix : ${m.prix} ₪ (commission ${m.commission.montant} ₪)`,
    "Ouvre ton espace coursier pour l'accepter : le premier qui accepte la prend.",
  ].filter(Boolean).join("\n");
}

// Lien d'accès envoyé au coursier approuvé (il se connecte, puis Rebecca active son compte)
export const lienAccesCoursier = (candidature, site = SITE) => `${site}/#/admin?coursier=${candidature}`;
export function lireAccesCoursier(hash) {
  const m = /[?&]coursier=([A-Za-z0-9]{10,40})/.exec(hash || "");
  return m ? m[1] : "";
}

// 19 nov. 2026 (modèle Wolt : on voit le trajet et le gain AVANT d'accepter) : distance récupération → livraison,
// temps estimé et gain par km. Vide si les adresses n'ont pas de position.
export function infosAvantAccepter(m = {}) {
  const ok = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
  if (!ok(m.depart) || !ok(m.arrivee)) return "";
  const km = Math.round(kmEntre(m.depart, m.arrivee) * 10) / 10;
  const min = Math.max(5, Math.round(km * MIN_PAR_KM));
  const pourToi = arrondi((Number(m.prix) || 0) - ((m.commission && Number(m.commission.montant)) || 0));
  const parKm = km > 0 ? ` · ${(Math.round((pourToi / km) * 10) / 10).toLocaleString("fr-FR")} ₪/km` : "";
  return `≈ ${km.toLocaleString("fr-FR")} km entre récupération et livraison · ≈ ${min} min${parKm}`;
}

/* ---------- 3 déc. 2026 (décisions de Rebecca, 19 h 03) ---------- */
// Fréquence des versements : choisie par Rebecca à l'ouverture du recrutement (réglage, sans développement)
export const FREQUENCES_VERSEMENT = [
  { v: "semaine", l: "Chaque semaine (dimanche → samedi)" },
  { v: "quinzaine", l: "Tous les 15 jours (du 1er au 15, du 16 à la fin du mois)" },
  { v: "mois", l: "Chaque mois" },
];
export const lireFrequence = (v) => (FREQUENCES_VERSEMENT.some((f) => f.v === v) ? v : "mois");
export function bornesPeriode(dateIso, frequence = "mois") {
  const f = lireFrequence(frequence);
  if (f === "semaine") return bornesSemaine(dateIso);
  const mois = dateIso.slice(0, 7);
  const b = bornesMois(mois);
  if (f === "quinzaine") return Number(dateIso.slice(8, 10)) <= 15 ? { debut: b.debut, fin: `${mois}-15` } : { debut: `${mois}-16`, fin: b.fin };
  return b;
}
export function libellePeriode({ debut, fin }) {
  const f = (d) => d.split("-").reverse().join("/");
  return `du ${f(debut)} au ${f(fin)}`;
}

// Frais : tous à la charge du coursier (carburant, stationnement, parking, péages, entretien, assurance…)
export const FRAIS_COURSIER = ["carburant", "stationnement et parking", "péages", "entretien du véhicule", "assurance et frais liés à son activité"];

// Incidents : annulation, colis perdu, abîmé, livré à une mauvaise adresse. Rebecca décide ; rien d'automatique.
export const TYPES_INCIDENT = [
  { v: "annulation", l: "Annulation ou abandon après acceptation" },
  { v: "perdu", l: "Colis perdu" },
  { v: "abime", l: "Colis abîmé" },
  { v: "mauvaise_adresse", l: "Livré à une mauvaise adresse" },
  { v: "reclamation", l: "Réclamation d'un client" },
  { v: "autre", l: "Autre" },
];
export const IMPUTATIONS = [
  { v: "a_determiner", l: "À déterminer" },
  { v: "coursier", l: "Imputable au coursier" },
  { v: "client", l: "Annulation ou faute du client" },
  { v: "force_majeure", l: "Force majeure" },
];
export const STATUTS_INCIDENT = [
  { v: "ouvert", l: "Ouvert" },
  { v: "en_verification", l: "En vérification" },
  { v: "retenue_validee", l: "Retenue validée" },
  { v: "classe", l: "Classé sans retenue" },
];
const DATE_INC = /^\d{4}-\d{2}-\d{2}$/;
const txtI = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
const montantI = (x) => { const n = nombre(x); return Number.isFinite(n) && n >= 0 && n <= 100000 ? arrondi(n) : 0; };
export function normaliserIncident(i = {}) {
  const v = i || {};
  return {
    id: txtI(v.id, 40), coursier: txtI(v.coursier, 128), nomCoursier: txtI(v.nomCoursier, 80), mission: txtI(v.mission, 40),
    date: DATE_INC.test(v.date || "") ? v.date : "", type: TYPES_INCIDENT.some((t) => t.v === v.type) ? v.type : "autre",
    imputation: IMPUTATIONS.some((t) => t.v === v.imputation) ? v.imputation : "a_determiner",
    statut: STATUTS_INCIDENT.some((t) => t.v === v.statut) ? v.statut : "ouvert",
    description: txtI(v.description, 1500), preuves: txtI(v.preuves, 1500),
    // préjudice : course, valeur justifiée du colis, commande remboursée au client
    montantCourse: montantI(v.montantCourse), valeurColis: montantI(v.valeurColis), commandeRemboursee: montantI(v.commandeRemboursee),
    justificatifValeur: txtI(v.justificatifValeur, 300), retenueValidee: montantI(v.retenueValidee),
    verificationJuridique: v.verificationJuridique === true, decisionLe: DATE_INC.test(v.decisionLe || "") ? v.decisionLe : "",
    historique: (Array.isArray(v.historique) ? v.historique : []).filter((h) => h && typeof h.texte === "string").slice(-50).map((h) => ({ date: DATE_INC.test(h.date || "") ? h.date : "", texte: txtI(h.texte, 300) })),
  };
}
// Montant maximum qu'il est possible de réclamer (selon l'imputation et le type d'incident)
export function prejudiceIncident(i) {
  const x = normaliserIncident(i);
  if (x.imputation !== "coursier") return 0;
  if (x.type === "annulation") return x.montantCourse;
  return arrondi(x.montantCourse + (x.justificatifValeur ? x.valeurColis : 0) + x.commandeRemboursee);
}
// Rebecca valide une retenue : imputable au coursier, vérification juridique cochée, montant <= préjudice justifié
export function validerRetenue(i, montant, aujourdhui) {
  const x = normaliserIncident(i);
  const m = montantI(montant);
  if (x.imputation !== "coursier") return { erreur: "Retenue possible seulement si la responsabilité du coursier est établie." };
  if (!x.verificationJuridique) return { erreur: "Coche d'abord « conformité juridique vérifiée »." };
  if (!(m > 0)) return { erreur: "Indique le montant de la retenue." };
  if (m > prejudiceIncident(x)) return { erreur: `Le montant dépasse le préjudice justifié (${prejudiceIncident(x)} ₪).` };
  const suite = { ...x, statut: "retenue_validee", retenueValidee: m, decisionLe: aujourdhui, historique: [...x.historique, { date: aujourdhui, texte: `Retenue validée : ${m} ₪` }] };
  return { erreur: "", incident: suite, reglement: { coursier: x.coursier, date: aujourdhui, sens: "retenue", montant: m, motif: `Incident du ${x.date.split("-").reverse().join("/")} : ${(TYPES_INCIDENT.find((t) => t.v === x.type) || {}).l}`.slice(0, 200), incident: x.id } };
}

// Clause de protection de la clientèle (texte du contrat ; sous réserve de validation juridique)
export const CLAUSE_NON_DETOURNEMENT = "Le coursier partenaire s'interdit de démarcher directement les clients qui lui sont confiés par Rebecca Services, de détourner des commandes et de proposer à ces clients de passer par lui pour contourner Rebecca Services. Un manquement établi peut entraîner la suspension ou la désactivation de son compte.";

// Relevé exportable (tableur, séparateur « ; » pour Excel / Numbers en français)
export function releveCsv(t, { nom = "", debut = "", fin = "" } = {}) {
  const n = (x) => String(arrondi(Number(x) || 0)).replace(".", ",");
  const q = (x) => `"${String(x == null ? "" : x).replace(/"/g, '""')}"`;
  const lignes = [["Relevé Rebecca Services", nom, `du ${debut} au ${fin}`].map(q).join(";"), "", ["Date", "Heure", "Lieu", "Moyen", "Prix", "Pourboire", "Commission", "Part coursier"].map(q).join(";")];
  for (const l of t.lignes || []) lignes.push([l.date, l.heure, l.lieu, l.moyenLabel, n(l.prix), n(l.pourboire), n(l.commission), n(l.partCoursier)].map(q).join(";"));
  lignes.push("");
  for (const [k, v] of [["Courses", t.nombre], ["Chiffre des courses", n(t.chiffre)], ["Pourboires", n(t.pourboires)], ["Brut", n(t.totalBrut)], ["Commissions Rebecca Services", n(t.commissions)], ["Net coursier", n(t.partCoursier)], ["Encaissé par Rebecca", n(t.encaisseParRebecca)], ["Gardé en espèces", n(t.gardeEnMain)], ["Retenues validées", n(t.retenues)], ["Remboursements", n(t.remboursements)], ["Retenue à la source", n(t.retenue)], ["Déjà versé au coursier", n(t.versesAuCoursier)], ["Payé par le coursier", n(t.payesParCoursier)], ["Solde (positif = à verser au coursier)", n(t.resteAPayer)]]) lignes.push([q(k), q(v)].join(";"));
  return "\uFEFF" + lignes.join("\n");
}
