// RESEAU DE PROFESSIONNELS PARTENAIRES (lance par Rebecca le 25 nov. 2026, 19h38)
// Logique pure (sans Firebase), testee dans tests/pros.test.mjs.
// Principe (Rebecca) : les pros sont des INDEPENDANTS qui font leur metier eux-memes. Rebecca leur offre une place sur
// son site (Referencement gratuit) et leur vend une formule Digital (Vitrine, Business, Pack Pro). Rebecca Services
// n'encaisse jamais l'argent de leurs prestations et n'en porte pas la responsabilite (« Prestataire independant »).
// Construit CACHE du public jusqu'a l'accord final de Rebecca (Reglages -> Pages du site -> « Professionnels »).
//
// Donnees (sans nouvelle regle Firebase, decision de Rebecca : « sans modifier encore les regles ») :
//  - admin/prosDossiers   : dossiers PRIVES (osek, telephone prive, statut, formule, justificatifs, journal) - Rebecca seule
//  - admin/prosDoc_<id>   : photos des justificatifs d'un pro - Rebecca seule
//  - reglages/prosCategories : metiers (publics)
//  - reglages/prosAnnuaire   : SEULEMENT les fiches acceptees et actives, champs publics uniquement
//  - reglages/prosImg_<id>   : logo et photos publiques d'une fiche
// Plus tard, avec les regles v37 : inscription en ligne (prosCandidatures), demandes et statistiques.

import { lirePlan, repartirSelonPlan } from "./planPaiement.js";
import { NOMS_HE_DEFAUT } from "./prosTextes.js";
import { MOTS_RS, categorieAnnuaireDepuisTexte, correspondDirect, correspond as correspondRecherche, prestationDeFiche, separerVille, trierAvecPriorite, villeCouverte } from "./recherche.js";

export const FORMULES_PRO = [
  { v: "referencement", l: "Référencement", detail: "Fiche standard dans l'annuaire (gratuit au lancement)" },
  { v: "vitrine", l: "Vitrine", detail: "Page professionnelle personnalisée : présentation, prestations, tarifs, coordonnées, WhatsApp" },
  { v: "business", l: "Business", detail: "Page professionnelle + espace administrateur + modules selon les besoins" },
  { v: "packpro", l: "Pack Pro", detail: "Agenda, fichier clients, rappels, statistiques" },
];
export const libelleFormule = (v) => (FORMULES_PRO.find((f) => f.v === v) || FORMULES_PRO[0]).l;
// Formules qui donnent une page personnalisee (lien vers leur page Digital)
export const formuleAvecPage = (v) => ["vitrine", "business", "packpro"].includes(v);
// Formules qui peuvent avoir un agenda en ligne (Business avec module agenda, Pack Pro) - etape C3
export const formuleAvecAgenda = (formule, modules = []) => formule === "packpro" || (formule === "business" && (modules || []).includes("agenda"));

// Metiers de depart (modifiables dans l'admin). Garde d'enfants : cachee jusqu'a l'avis du juriste (decision 3).
// Ce qui pourrait intéresser un pro inscrit gratuitement (facultatif, privé : jamais dans l'annuaire public)
export const INTERETS_PRO = [
  { v: "vitrine", l: "Une vitrine personnalisée" },
  { v: "agenda", l: "Un agenda et la réservation en ligne" },
  { v: "catalogue", l: "Un catalogue et des commandes" },
  { v: "clients", l: "Un fichier clients et des rappels" },
  { v: "livraisons", l: "Des livraisons" },
  { v: "site", l: "Un site ou une application à mon nom" },
];
export const libellesInterets = (l) => (l || []).map((v) => (INTERETS_PRO.find((i) => i.v === v) || {}).l).filter(Boolean);
export const CATEGORIES_DEFAUT = [
  { id: "beaute", nom: "Beauté et bien-être", icone: "💅", visible: true },
  { id: "menage", nom: "Ménage et entretien", icone: "🧽", visible: true },
  { id: "travaux", nom: "Travaux et dépannage", icone: "🛠️", visible: true },
  { id: "traiteur", nom: "Traiteurs et pâtisserie", icone: "🍰", visible: true },
  { id: "evenements", nom: "Événements et animation", icone: "🎉", visible: true },
  { id: "cours", nom: "Cours et soutien scolaire", icone: "📚", visible: true },
  { id: "sante", nom: "Santé et accompagnement", icone: "🩺", visible: true },
  { id: "garde", nom: "Garde d'enfants", icone: "🧸", visible: false, sensible: true },
  // 3 déc. 2026 (Rebecca : « une vraie catégorie Mode & Boutiques dans l'annuaire complet »)
  { id: "mode", nom: "Mode et boutiques", icone: "👗", visible: true },
  // 3 déc. 2026 (Rebecca) : catégorie Coursiers conservée dans le réseau, même avant l'ouverture du recrutement
  { id: "coursiers", nom: "Coursiers (prochainement)", icone: "🛵", visible: true },
  // 3 déc. 2026 (Rebecca, retour iPhone) : de vraies catégories pour le numérique et pour les boutiques et créations
  { id: "digital", nom: "Digital et informatique", icone: "💻", visible: true },
  { id: "creations", nom: "Boutiques, artisanat et créations", icone: "🎨", visible: true },
  { id: "autres", nom: "Autres métiers", icone: "✨", visible: true },
];
// Catégories ajoutées après coup : présentes même si la liste enregistrée par Rebecca est plus ancienne (placées avant « Autres »)
const CATEGORIES_GARANTIES = ["mode", "coursiers", "digital", "creations"];
// 3 déc. 2026 : mes activités enregistrées dans « Autres métiers » vont dans leur vraie catégorie (sans toucher aux dossiers)
export const CATEGORIE_RS_ANNUAIRE = { epoxy: "creations", digital: "digital" };
// Localisation sans répétition : « Netanya · Netanya – sur rendez-vous » devient « Netanya – sur rendez-vous »
export function lieuFiche(villes, zone) {
  const v = String(Array.isArray(villes) ? villes.join(", ") : villes || "").trim();
  const z = String(zone || "").trim();
  if (!z) return v;
  if (!v) return z;
  const n = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
  if (n(z).startsWith(n(v)) || n(z).includes(n(v))) return z;
  if (n(v).includes(n(z))) return v;
  return `${v} · ${z}`;
}

const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
const idOk = (x) => typeof x === "string" && /^[a-z0-9_-]{2,40}$/.test(x);
// Code d'invitation de l'espace pro (lien #/admin?pro=CODE) : impossible a deviner
export function nouveauCodeInvitation() {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const t = new Uint8Array(16);
  (globalThis.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(t);
  return [...t].map((x) => c[x % c.length]).join("");
}
export const nouvelIdPro = () => `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`.slice(0, 24);

export function lireCategories(json) {
  let l = null;
  try {
    l = typeof json === "string" ? JSON.parse(json) : json;
  } catch {
    l = null;
  }
  if (!Array.isArray(l) || !l.length) return CATEGORIES_DEFAUT.map((c) => ({ ...c, nomHe: NOMS_HE_DEFAUT[c.id] || "" }));
  const vus = new Set();
  const liste = l
    .filter((c) => c && idOk(c.id) && !vus.has(c.id) && vus.add(c.id))
    .slice(0, 40)
    .map((c) => ({ id: c.id, nom: txt(c.nom, 60) || c.id, nomHe: txt(c.nomHe, 60) || NOMS_HE_DEFAUT[c.id] || "", icone: txt(c.icone, 4) || "✨", visible: c.visible !== false, sensible: c.sensible === true }));
  for (const id of CATEGORIES_GARANTIES) {
    if (liste.some((c) => c.id === id)) continue;
    const c = CATEGORIES_DEFAUT.find((x) => x.id === id);
    const iAutres = liste.findIndex((x) => x.id === "autres");
    liste.splice(iAutres < 0 ? liste.length : iAutres, 0, { ...c, nomHe: NOMS_HE_DEFAUT[id] || "", sensible: false });
  }
  return liste;
}
export const categoriesVisibles = (cats) => (cats || []).filter((c) => c.visible);
export const nomCategorie = (cats, id) => ((cats || []).find((c) => c.id === id) || { nom: "Autres métiers" }).nom;

/* ---------- Statuts du dossier ---------- */
export const STATUTS_PRO = [
  { v: "brouillon", l: "Brouillon" },
  { v: "soumis", l: "Soumis" },
  { v: "en_examen", l: "En examen" },
  { v: "accepte", l: "Accepté" },
  { v: "refuse", l: "Refusé" },
  { v: "suspendu", l: "Suspendu" },
];
export const libelleStatutPro = (v) => (STATUTS_PRO.find((s) => s.v === v) || { l: v }).l;
const TRANSITIONS = {
  brouillon: ["soumis", "en_examen", "refuse"],
  soumis: ["en_examen", "accepte", "refuse"],
  en_examen: ["accepte", "refuse", "soumis"],
  accepte: ["suspendu"],
  suspendu: ["accepte", "refuse"],
  refuse: ["en_examen"],
};
export const statutsPossibles = (statut) => TRANSITIONS[statut] || [];

// Changer le statut : jamais de saut interdit ; un refus ou une suspension demandent un motif ; trace dans le journal
export function changerStatut(dossier, nouveau, motif = "", quandMs = Date.now()) {
  if (!dossier) return { erreur: "Dossier introuvable." };
  if (!statutsPossibles(dossier.statut).includes(nouveau)) return { erreur: `Impossible de passer de « ${libelleStatutPro(dossier.statut)} » à « ${libelleStatutPro(nouveau)} ».` };
  const m = txt(motif, 300);
  if ((nouveau === "refuse" || nouveau === "suspendu") && !m) return { erreur: "Écris le motif (il reste dans le journal)." };
  const suite = { ...dossier, statut: nouveau, majLeMs: quandMs };
  // Une suspension ou un refus retire la fiche de l'annuaire ; le badge tombe aussi en cas de refus
  if (nouveau === "suspendu" || nouveau === "refuse") suite.actif = false;
  if (nouveau === "accepte") suite.actif = true;
  if (nouveau === "refuse") suite.badge = false;
  return { erreur: "", dossier: ajouterJournal(suite, `Statut : ${libelleStatutPro(nouveau)}${m ? ` — ${m}` : ""}`, quandMs) };
}
export function ajouterJournal(dossier, texte, quandMs = Date.now()) {
  const j = Array.isArray(dossier.journal) ? dossier.journal : [];
  return { ...dossier, journal: [{ leMs: quandMs, texte: txt(texte, 300) }, ...j].slice(0, 60) };
}

/* ---------- Justificatifs et badge « Partenaire verifie » ---------- */
export const TYPES_JUSTIF = [
  { v: "identite", l: "Pièce d'identité", toujours: true },
  { v: "osek", l: "Numéro d'osek (immatriculation)", toujours: true },
  { v: "assurance", l: "Assurance professionnelle", toujours: true },
  { v: "qualification", l: "Diplôme ou qualification", toujours: false },
  { v: "references", l: "Références vérifiables", toujours: false },
  { v: "autre", l: "Autre document", toujours: false },
];
export const libelleJustif = (v) => (TYPES_JUSTIF.find((t) => t.v === v) || { l: v }).l;
// Pieces demandees pour un metier (decision 3) : identite, osek, assurance ; + references pour un metier sensible
export function justificatifsDemandes(categorie, qualificationNecessaire = false) {
  const l = TYPES_JUSTIF.filter((t) => t.toujours).map((t) => t.v);
  if (qualificationNecessaire) l.push("qualification");
  if (categorie && categorie.sensible) l.push("references");
  return l;
}
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const ajouterJoursIso = (iso, n) => {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10);
};
// Etat d'une piece : manquante, a controler, valide, bientot expiree (30 jours), expiree
export function etatJustif(j, aujourdhui) {
  if (!j || !j.recu) return "manquant";
  if (!j.controle) return "a_controler";
  if (j.expire && DATE_OK.test(j.expire)) {
    if (j.expire < aujourdhui) return "expire";
    if (j.expire <= ajouterJoursIso(aujourdhui, 30)) return "bientot";
  }
  return "valide";
}
export const LIBELLES_ETAT_JUSTIF = { manquant: "Manquant", a_controler: "À contrôler", valide: "Valide", bientot: "Expire bientôt", expire: "Expiré" };
// Ce qui manque pour donner (ou garder) le badge
export function manquePourBadge(dossier, categories, aujourdhui) {
  const cat = (categories || []).find((c) => c.id === dossier.categorie);
  const demandes = justificatifsDemandes(cat, dossier.qualificationNecessaire === true);
  const pieces = dossier.justificatifs || {};
  const manque = demandes.filter((v) => !["valide", "bientot"].includes(etatJustif(pieces[v], aujourdhui))).map(libelleJustif);
  // 3 déc. 2026 (décision PR #250, rappelée lors de l'incident Mode & Tendances 26) : osek obligatoire pour le badge
  if (!String(dossier.osek || "").replace(/\D/g, "")) manque.unshift("numéro d'osek");
  return manque;
}
// Le badge s'affiche seulement s'il a ete donne a la main ET que toutes les pieces demandees sont encore valides
export const badgeActif = (dossier, categories, aujourdhui) => dossier.badge === true && dossier.statut === "accepte" && manquePourBadge(dossier, categories, aujourdhui).length === 0;
// Alertes pour Rebecca : pieces expirees ou qui expirent dans 30 jours, chez les pros acceptes
export function alertesJustificatifs(dossiers, aujourdhui) {
  const sortie = [];
  for (const d of dossiers || []) {
    if (d.statut !== "accepte") continue;
    for (const [v, j] of Object.entries(d.justificatifs || {})) {
      const e = etatJustif(j, aujourdhui);
      if (e === "expire" || e === "bientot") sortie.push({ id: d.id, nom: d.nomCommercial, piece: libelleJustif(v), etat: e, expire: j.expire });
    }
  }
  return sortie.sort((a, b) => String(a.expire).localeCompare(String(b.expire)));
}

/* ---------- Enregistrement sûr de la liste des dossiers (incident du 3 déc. 2026) ----------
   Tous les dossiers sont dans UN document (admin/prosDossiers). Avant, chaque enregistrement réécrivait la liste
   telle que l'écran la connaissait : une liste périmée (autre onglet, autre appareil, écran ouvert depuis longtemps)
   pouvait effacer un dossier ajouté entre-temps ou remettre une ancienne version d'une fiche.
   Désormais : on relit la liste du serveur au moment d'écrire, on garde pour chaque dossier la version la plus récente
   (majLeMs), on ne retire jamais un dossier qui n'est pas explicitement supprimé, et un champ rempli sur le serveur
   n'est jamais vidé par une copie plus ancienne. */
export function fusionnerDossiers(serveur = [], local = [], supprimes = []) {
  const parId = new Map((serveur || []).filter((d) => d && d.id).map((d) => [d.id, d]));
  const vus = new Set();
  const sortie = [];
  for (const l of local || []) {
    if (!l || !l.id || supprimes.includes(l.id) || vus.has(l.id)) continue;
    vus.add(l.id);
    const s = parId.get(l.id);
    if (!s) { sortie.push(l); continue; }
    const plusRecentServeur = (Number(s.majLeMs) || 0) > (Number(l.majLeMs) || 0);
    sortie.push(plusRecentServeur ? s : l);
  }
  for (const s of serveur || []) if (s && s.id && !vus.has(s.id) && !supprimes.includes(s.id)) sortie.push(s);
  return sortie;
}

/* ---------- Dossier (prive) ---------- */
export const LANGUES = ["Français", "Hébreu", "Anglais", "Russe", "Espagnol", "Arabe", "Amharique"];
export const dossierVide = () => ({
  id: "", statut: "brouillon", actif: false, badge: false, formule: "referencement", modules: [],
  nomCommercial: "", prenom: "", nom: "", categorie: "", metier: "", description: "", prestations: "", tarifs: "",
  villes: "", zone: "", langues: ["Français"], horaires: "", telephone: "", whatsapp: "", whatsappPublic: true,
  email: "", osek: "", siteDigital: "", qualificationNecessaire: false, notePrivee: "", justificatifs: {}, journal: [],
  creeLeMs: 0, majLeMs: 0, source: "admin",
  projetDigital: "", abonnement: { mensuel: 0, debut: "", paiements: [], actif: false }, compteEmail: "", codeInvitation: "",
  instagram: "", facebook: "", tiktok: "", siteWeb: "", activiteRS: false,
});
export function normaliserDossier(d) {
  const v = { ...dossierVide(), ...(d || {}) };
  const justificatifs = {};
  for (const t of TYPES_JUSTIF) {
    const j = (v.justificatifs || {})[t.v];
    if (j && typeof j === "object") justificatifs[t.v] = { recu: j.recu === true, controle: j.controle === true, expire: DATE_OK.test(j.expire || "") ? j.expire : "", note: txt(j.note, 120), photo: j.photo === true };
  }
  return {
    id: txt(v.id, 30),
    statut: STATUTS_PRO.some((s) => s.v === v.statut) ? v.statut : "brouillon",
    actif: v.actif === true,
    badge: v.badge === true,
    formule: FORMULES_PRO.some((f) => f.v === v.formule) ? v.formule : "referencement",
    // 3 déc. 2026 (Rebecca : « une fois inscrits, je saurai quoi leur proposer ») : ce qui intéresserait le pro plus tard
    interets: Array.isArray(v.interets) ? v.interets.filter((x) => INTERETS_PRO.some((i) => i.v === x)) : [],
    modules: Array.isArray(v.modules) ? v.modules.filter((m) => typeof m === "string").slice(0, 10) : [],
    nomCommercial: txt(v.nomCommercial, 80),
    prenom: txt(v.prenom, 40),
    nom: txt(v.nom, 40),
    categorie: txt(v.categorie, 40),
    metier: txt(v.metier, 80),
    description: txt(v.description, 1200),
    prestations: txt(v.prestations, 1200),
    tarifs: txt(v.tarifs, 600),
    villes: txt(v.villes, 200),
    zone: txt(v.zone, 200),
    langues: Array.isArray(v.langues) ? v.langues.filter((l) => LANGUES.includes(l)).slice(0, 7) : [],
    horaires: txt(v.horaires, 300),
    telephone: txt(v.telephone, 20),
    whatsapp: txt(v.whatsapp, 20),
    whatsappPublic: v.whatsappPublic !== false,
    email: txt(v.email, 100),
    osek: txt(v.osek, 20),
    siteDigital: /^https:\/\/[^\s]{4,200}$/.test(String(v.siteDigital || "").trim()) ? String(v.siteDigital).trim() : "",
    qualificationNecessaire: v.qualificationNecessaire === true,
    notePrivee: txt(v.notePrivee, 1000),
    justificatifs,
    journal: Array.isArray(v.journal) ? v.journal.filter((x) => x && typeof x.texte === "string").slice(0, 60) : [],
    creeLeMs: Number(v.creeLeMs) || 0,
    majLeMs: Number(v.majLeMs) || 0,
    source: v.source === "inscription" ? "inscription" : "admin",
    projetDigital: txt(v.projetDigital, 40),
    abonnement: lireAbonnement(v.abonnement),
    compteEmail: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v.compteEmail || "").trim()) ? String(v.compteEmail).trim().toLowerCase() : "",
    codeInvitation: /^[A-Za-z0-9]{12,40}$/.test(String(v.codeInvitation || "")) ? v.codeInvitation : "",
    // 26 nov. 2026 : réseaux du pro, et « Activité Rebecca Services » (les activités de Rebecca elle-même)
    instagram: txt(v.instagram, 120),
    facebook: txt(v.facebook, 200),
    tiktok: txt(v.tiktok, 120),
    siteWeb: txt(v.siteWeb, 200),
    activiteRS: v.activiteRS === true,
    // 2 déc. 2026 : fiche de test / démonstration (jamais publique, hors stats, CA, abonnements, 10 places, rappels)
    demo: v.demo === true,
    // 3 déc. 2026 (Club Partenaires) : code du parrain reçu à l'inscription ; mise en avant gagnée (dernier jour inclus)
    parrain: /^RS[A-Z2-9]{6}$/.test(String(v.parrain || "").toUpperCase().replace(/[^A-Z0-9]/g, "")) ? String(v.parrain).toUpperCase().replace(/[^A-Z0-9]/g, "") : "",
    miseEnAvantJusqua: DATE_OK.test(v.miseEnAvantJusqua || "") ? v.miseEnAvantJusqua : "",
    // 4 déc. 2026 (Rebecca, 10 h 07) : fiche remplie en hébreu → l'hébreu reste, la traduction française s'affiche dessous
    traductionFr: lireTraductionFr(v.traductionFr),
  };
}

/* ---------- Traduction française des fiches remplies en hébreu (4 déc. 2026) ---------- */
// Champs traduisibles et leur longueur maximale (les mêmes que les champs d'origine)
export const CHAMPS_TRADUCTION = [
  { v: "nomCommercial", l: "Nom commercial", n: 80 },
  { v: "metier", l: "Spécialité", n: 80 },
  { v: "description", l: "Présentation", n: 1200, multi: true },
  { v: "prestations", l: "Prestations", n: 1200, multi: true },
  { v: "tarifs", l: "Tarifs indicatifs", n: 600 },
  { v: "villes", l: "Villes", n: 200 },
  { v: "zone", l: "Zone d'intervention", n: 200 },
  { v: "horaires", l: "Horaires", n: 300 },
];
export const contientHebreu = (s) => /[\u0590-\u05FF]/.test(String(s || ""));
export function lireTraductionFr(t) {
  const v = t && typeof t === "object" ? t : {};
  const r = {};
  for (const c of CHAMPS_TRADUCTION) {
    const x = txt(v[c.v], c.n);
    if (x) r[c.v] = x;
  }
  return r;
}
// Champs de la fiche écrits en hébreu (ceux qui ont besoin d'une traduction)
export const champsEnHebreu = (d) => CHAMPS_TRADUCTION.filter((c) => contientHebreu((d || {})[c.v]));
// Champs en hébreu encore sans traduction (pour le signaler à Rebecca)
export const traductionsManquantes = (d) => champsEnHebreu(d).filter((c) => !lireTraductionFr((d || {}).traductionFr)[c.v]);
// Premières traductions faites par Claude (4 déc. 2026), utilisées tant que Rebecca n'a rien enregistré pour ce pro
export const TRADUCTIONS_INITIALES = {
  pmwyn2p7p6yg9: {
    nomCommercial: "Levi le technicien",
    metier: "Réparation de tous les appareils électriques",
    description: "Je suis technicien en électroménager : machines à laver, sèche-linge, lave-vaisselle, fours, réfrigérateurs, climatiseurs, Dyson.",
    villes: "Tel-Aviv",
    zone: "Toute la région du Centre",
  },
};
// Traduction à afficher : celle du dossier, complétée par la traduction initiale pour les champs encore vides ;
// seulement pour les champs réellement écrits en hébreu.
export function traductionDe(f) {
  if (!f) return {};
  const base = { ...lireTraductionFr(TRADUCTIONS_INITIALES[f.id]), ...lireTraductionFr(f.traductionFr) };
  const r = {};
  for (const c of champsEnHebreu(f)) if (base[c.v]) r[c.v] = base[c.v];
  return r;
}
// Lien public d'un réseau : accepte « @compte », « compte » ou une adresse complète ; "" si rien d'utilisable
export function lienReseau(type, valeur) {
  const v = String(valeur || "").trim();
  if (!v) return "";
  if (/^https:\/\/[^\s]{4,200}$/.test(v)) return v;
  if (/^(www\.|[a-z0-9-]+\.[a-z]{2,})/i.test(v) && type === "site") return "https://" + v.replace(/^https?:\/\//, "");
  const compte = v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?(instagram|facebook|tiktok)\.com\/@?/i, "").replace(/\/$/, "");
  if (!/^[A-Za-z0-9._-]{2,60}$/.test(compte)) return "";
  if (type === "instagram") return `https://www.instagram.com/${compte}`;
  if (type === "facebook") return `https://www.facebook.com/${compte}`;
  if (type === "tiktok") return `https://www.tiktok.com/@${compte}`;
  return "";
}

/* ---------- Abonnement mensuel (Vitrine, Business, Pack Pro) ----------
   Le montant est celui du devis accepte dans Projets Digital (grille validee) : Rebecca le recopie, aucun tarif n'est
   fixe ici. Les paiements de l'abonnement sont notes a part : jamais melanges avec les livraisons. */
export function lireAbonnement(a) {
  const v = a && typeof a === "object" ? a : {};
  return {
    mensuel: Math.max(0, Math.min(100000, Math.round((Number(v.mensuel) || 0) * 100) / 100)),
    debut: DATE_OK.test(v.debut || "") ? v.debut : "",
    actif: v.actif === true,
    paiements: (Array.isArray(v.paiements) ? v.paiements : [])
      .filter((p) => p && DATE_OK.test(p.date || "") && Number(p.montant) > 0)
      .slice(0, 120)
      .map((p) => ({ date: p.date, montant: Math.round(Number(p.montant) * 100) / 100, moyen: txt(p.moyen, 30), mois: /^\d{4}-\d{2}$/.test(p.mois || "") ? p.mois : p.date.slice(0, 7), objet: p.objet === "creation" ? "creation" : "abonnement", ...(/^[a-z0-9]{4,24}$/.test(p.preuve || "") ? { preuve: p.preuve } : {}), ...(/^\d{4}-\d{2}$/.test(p.echeance || "") ? { echeance: p.echeance } : {}) })),
    // 4 déc. 2026 : plan de paiement (création en plusieurs fois + abonnement), repris du tarif accepté
    ...(lirePlan(v.plan) ? { plan: lirePlan(v.plan) } : {}),
  };
}
const moisEntre = (debut, fin) => (Number(fin.slice(0, 4)) - Number(debut.slice(0, 4))) * 12 + Number(fin.slice(5, 7)) - Number(debut.slice(5, 7));
const moisPlus = (mois, n) => {
  const d = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
// Etat de l'abonnement a une date : mois dus (le mois de debut compte), payes, en retard, prochaine echeance
export function etatAbonnement(a, aujourdhui) {
  const ab = lireAbonnement(a);
  if (!ab.actif || !ab.debut || !(ab.mensuel > 0)) return { actif: false, dus: 0, payes: 0, retard: 0, encaisse: ab.paiements.filter((p) => p.objet !== "creation").reduce((s, p) => s + p.montant, 0), prochaine: "" };
  const dus = aujourdhui < ab.debut ? 0 : moisEntre(ab.debut.slice(0, 7), aujourdhui.slice(0, 7)) + 1;
  // 4 déc. 2026 : les versements de la création du site sont notés à part (objet « creation ») et ne comptent pas comme des mois d'abonnement
  const encaisse = Math.round(ab.paiements.filter((p) => p.objet !== "creation").reduce((s, p) => s + p.montant, 0) * 100) / 100;
  const payes = Math.floor((encaisse + 0.001) / ab.mensuel);
  const jour = ab.debut.slice(8, 10);
  const prochaineMois = moisPlus(ab.debut.slice(0, 7), payes);
  return { actif: true, dus, payes, retard: Math.max(0, dus - payes), encaisse, prochaine: `${prochaineMois}-${jour > "28" ? "28" : jour}` };
}

// Un paiement reçu en une fois (ex. 181,50 = 122,50 de création + 59 d'abonnement) → deux lignes séparées
export function repartirPaiement({ date, montant, moyen, objet }, mensuel, plan = null) {
  const m = Math.round((Number(montant) || 0) * 100) / 100;
  if (!(m > 0)) return [];
  if (objet === "creation") return [{ date, montant: m, moyen, objet: "creation" }];
  // 4 déc. 2026, 14 h 29 : avec un échéancier, « les deux » suit le mois du paiement (ex. 181,50 = 59 + 122,50)
  if (objet === "les-deux" && lirePlan(plan)) {
    const r = repartirSelonPlan(plan, { date, montant: m, moyen });
    if (r && r.length) return r;
  }
  // sans échéancier et sans abonnement plus petit que le montant, on ne devine pas : rien n'est noté (message à l'écran)
  if (objet === "les-deux" && !(mensuel > 0 && m > mensuel)) return [];
  if (objet === "les-deux" && mensuel > 0 && m > mensuel) return [{ date, montant: Math.round(mensuel * 100) / 100, moyen, objet: "abonnement" }, { date, montant: Math.round((m - mensuel) * 100) / 100, moyen, objet: "creation" }];
  return [{ date, montant: m, moyen, objet: "abonnement" }];
}
export function encaisseCreation(a) {
  return Math.round(lireAbonnement(a).paiements.filter((p) => p.objet === "creation").reduce((s, p) => s + p.montant, 0) * 100) / 100;
}

/* ---------- « Deux en un » : livraisons de Rebecca Services pour un pro ----------
   Ce sont des demandes normales (grille de prix validee), rattachees au pro par Rebecca (champ proPartenaire) :
   leur argent est compte a part de l'abonnement Digital. */
export function livraisonsDuPro(demandes, proId) {
  return (demandes || []).filter((d) => d.proPartenaire === proId).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
export function encaisseDe(resId, mouvements) {
  return Math.round((mouvements || []).filter((m) => m.resId === resId).reduce((s, m) => s + (m.kind === "paiement" || m.kind === "correction" ? Number(m.montant) || 0 : m.kind === "remboursement_effectue" ? -(Number(m.montant) || 0) : 0), 0) * 100) / 100;
}

/* ---------- Tableau de bord du reseau (Rebecca) ---------- */
// projets = projetsDigital [{ id, echeances }] ; recuProjet(id) = montant encaisse sur ce projet
export function tableauReseau({ dossiers: tous = [], categories = [], demandes = [], mouvements = [], recuProjet = () => 0, stats = {}, aujourdhui, du = "", au = "9999-12-31" }) {
  // Les fiches de démonstration ne comptent jamais (2 déc. 2026)
  const dossiers = (tous || []).filter((d) => !(d && d.demo === true));
  const n = (s) => dossiers.filter((d) => d.statut === s).length;
  const dansPeriode = (date) => date >= du && date <= au;
  const formules = Object.fromEntries(FORMULES_PRO.map((f) => [f.v, dossiers.filter((d) => d.statut === "accepte" && d.formule === f.v).length]));
  const lignes = dossiers.map((d) => {
    const ab = etatAbonnement(d.abonnement, aujourdhui);
    const abPeriode = lireAbonnement(d.abonnement).paiements.filter((p) => dansPeriode(p.date)).reduce((s, p) => s + p.montant, 0);
    const livs = livraisonsDuPro(demandes, d.id).filter((x) => dansPeriode(x.date || ""));
    const livEncaisse = livs.reduce((s, x) => s + encaisseDe(x.id, mouvements), 0);
    const digital = d.projetDigital ? recuProjet(d.projetDigital) : 0;
    const st = stats[d.id] || {};
    return { id: d.id, nom: d.nomCommercial, statut: d.statut, formule: d.formule, abonnement: ab, abonnementPeriode: Math.round(abPeriode * 100) / 100, livraisons: livs.length, livraisonsEncaisse: Math.round(livEncaisse * 100) / 100, digital, visites: Number(st.visites) || 0, clics: Number(st.whatsapp) || 0, rdv: Number(st.rdv) || 0, partages: Number(st.partages) || 0, total: Math.round((abPeriode + livEncaisse + digital) * 100) / 100 };
  });
  const somme = (k) => Math.round(lignes.reduce((s, l) => s + (Number(l[k]) || 0), 0) * 100) / 100;
  return {
    actifs: dossiers.filter((d) => d.statut === "accepte" && d.actif).length,
    suspendus: n("suspendu"),
    enAttente: n("soumis") + n("en_examen") + n("brouillon"),
    refuses: n("refuse"),
    formules,
    abonnementsActifs: lignes.filter((l) => l.abonnement.actif).length,
    abonnementsEnRetard: lignes.filter((l) => l.abonnement.retard > 0).map((l) => ({ id: l.id, nom: l.nom, retard: l.abonnement.retard })),
    aRenouveler: alertesJustificatifs(dossiers, aujourdhui),
    revenusDigital: somme("digital"),
    revenusAbonnements: somme("abonnementPeriode"),
    revenusLivraisons: somme("livraisonsEncaisse"),
    total: somme("total"),
    lignes: lignes.sort((a, b) => b.total - a.total),
    categoriesCachees: categories.filter((c) => !c.visible).map((c) => c.nom),
  };
}
const telOk = (t) => String(t || "").replace(/\D/g, "").length >= 9;
export function erreursDossier(d) {
  const e = {};
  if (!d.nomCommercial) e.nomCommercial = "Nom commercial obligatoire.";
  if (!d.categorie) e.categorie = "Choisis le métier.";
  if (!d.villes) e.villes = "Au moins une ville.";
  if (!telOk(d.whatsapp) && !telOk(d.telephone)) e.whatsapp = "Un numéro de téléphone ou WhatsApp.";
  if (d.osek && !/^\d{6,10}$/.test(d.osek.replace(/\D/g, ""))) e.osek = "Numéro d'osek : 6 à 10 chiffres.";
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) e.email = "Adresse e-mail incorrecte.";
  return e;
}
export function lireDossiers(json) {
  let l = [];
  try {
    l = typeof json === "string" ? JSON.parse(json) : json;
  } catch {
    l = [];
  }
  return (Array.isArray(l) ? l : []).map(normaliserDossier).filter((d) => d.id).slice(0, 400);
}

// 2 déc. 2026 (Rebecca : « un pro que j'ai validé n'apparaît pas ») : pourquoi une fiche n'est pas dans l'annuaire
export function raisonHorsAnnuaire(dossier, categories) {
  const d = normaliserDossier(dossier);
  const cat = (categories || []).find((c) => c.id === d.categorie);
  if (d.demo) return "fiche de démonstration";
  if (d.statut !== "accepte") return `statut « ${libelleStatutPro(d.statut)} » : passe-le en « Accepté »`;
  if (!d.actif) return "fiche désactivée";
  if (!cat) return "aucun métier choisi : choisis sa catégorie";
  if (!cat.visible) return `le métier « ${cat.nom} » est caché`;
  return "";
}
/* ---------- Fiche publique : SEULEMENT les acceptes et actifs, SEULEMENT les champs publics ---------- */
export function fichePublique(dossier, categories, aujourdhui) {
  const d = normaliserDossier(dossier);
  const cat = (categories || []).find((c) => c.id === d.categorie);
  if (d.demo || d.statut !== "accepte" || !d.actif || !cat || !cat.visible) return null;
  // 3 déc. 2026 : un pro rangé dans « Autres métiers » va dans la catégorie que décrivent son métier et sa présentation
  // (ex. Mode & Tendances 26 → Mode et boutiques). Rebecca peut toujours choisir une autre catégorie dans la fiche.
  const auto = d.categorie === "autres" && !d.activiteRS ? categorieAnnuaireDepuisTexte(`${d.nomCommercial} ${d.metier} ${d.prestations} ${d.description}`) : "";
  const catAuto = auto && (categories || []).find((c) => c.id === auto && c.visible);
  return {
    id: d.id,
    nomCommercial: d.nomCommercial,
    categorie: catAuto ? auto : d.categorie,
    metier: d.metier,
    description: d.description,
    prestations: d.prestations,
    tarifs: d.tarifs || "Sur devis",
    villes: d.villes,
    zone: d.zone,
    langues: d.langues,
    horaires: d.horaires,
    whatsapp: d.whatsappPublic ? d.whatsapp || d.telephone : "",
    telephone: d.whatsappPublic ? d.telephone : "",
    formule: d.formule,
    siteDigital: formuleAvecPage(d.formule) ? d.siteDigital : "",
    verifie: badgeActif(d, categories, aujourdhui),
    instagram: lienReseau("instagram", d.instagram),
    facebook: lienReseau("facebook", d.facebook),
    tiktok: lienReseau("tiktok", d.tiktok),
    siteWeb: lienReseau("site", d.siteWeb),
    activiteRS: d.activiteRS,
    // Club Partenaires : mise en avant dans l'annuaire jusqu'à cette date (comprise)
    ...(d.miseEnAvantJusqua && d.miseEnAvantJusqua >= (aujourdhui || "") ? { avantJusqua: d.miseEnAvantJusqua } : {}),
    ...(Object.keys(traductionDe(d)).length ? { traductionFr: traductionDe(d) } : {}),
  };
}
export const annuairePublic = (dossiers, categories, aujourdhui) => (dossiers || []).map((d) => fichePublique(d, categories, aujourdhui)).filter(Boolean)
  .map((f) => (f.activiteRS && f.categorie === "autres" && CATEGORIE_RS_ANNUAIRE[prestationDeFiche(f)] ? { ...f, categorie: CATEGORIE_RS_ANNUAIRE[prestationDeFiche(f)] } : f));
export function lireAnnuaire(json) {
  let l = [];
  try {
    l = typeof json === "string" ? JSON.parse(json) : json;
  } catch {
    l = [];
  }
  // 2 déc. 2026 (Rebecca : « RegenX by rebecca, ce n'est pas mon logo ») : mes activités gardent toujours leur nom officiel
  return Array.isArray(l) ? l.filter((f) => f && typeof f.id === "string" && f.nomCommercial).slice(0, 400).map((f) => (f.activiteRS && NOMS_RS[prestationDeFiche(f)] ? { ...f, nomCommercial: NOMS_RS[prestationDeFiche(f)] } : f))
    // 3 déc. 2026 : fiche publiée avant la catégorie Mode (ou rangée dans « Autres ») → rangée selon son activité, tout de suite
    .map((f) => (f.activiteRS && f.categorie === "autres" && CATEGORIE_RS_ANNUAIRE[prestationDeFiche(f)] ? { ...f, categorie: CATEGORIE_RS_ANNUAIRE[prestationDeFiche(f)] } : f))
    .map((f) => { const a = f.categorie === "autres" && !f.activiteRS ? categorieAnnuaireDepuisTexte(`${f.nomCommercial} ${f.metier || ""} ${f.prestations || ""} ${f.description || ""}`) : ""; return a ? { ...f, categorie: a } : f; }) : [];
}
export const NOMS_RS = { nails: "Nails Prestige", hair: "Prestige Hair", regenx: "RegenX", slim: "Prestige Slim & Lift", epoxy: "Boutique Epoxy", digital: "Digital & Applications" };

/* ---------- Recherche ---------- */
export const sansAccents = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[''`-]/g, " ").replace(/\s+/g, " ").trim();
// 27 nov. 2026, 15h30 (Rebecca, décision définitive) : ses activités (« Activité Rebecca Services ») passent TOUJOURS
// en premier quand elles correspondent (métier, catégorie, ville, zone), puis les partenaires. Recherche tolérante
// (synonymes, fautes courantes, Natanya / Natania…) et ville tapée dans la recherche (« ongles natania »).
export function rechercherPros(fiches, { categorie = "", ville = "", texte = "" } = {}, priorite = []) {
  const sep = separerVille(texte, (fiches || []).flatMap((f) => `${f.villes || ""},${traductionDe(f).villes || ""}`.split(/[,;/]/)));
  const v = ville || sep.ville;
  const t = ville ? texte : sep.reste;
  const nomsCats = (f) => (f.nomCategorie || "");
  const liste = (fiches || []).filter((f) => {
    if (categorie && f.categorie !== categorie) return false;
    const tr = traductionDe(f);
    if (v && !villeCouverte(v, `${f.villes}, ${f.zone}, ${tr.villes || ""}, ${tr.zone || ""}`)) return false;
    const motsRS = f.activiteRS ? MOTS_RS[prestationDeFiche(f)] || "" : "";
    if (sansAccents(t) && !correspondRecherche(t, `${f.nomCommercial} ${f.metier} ${f.description} ${f.prestations} ${nomsCats(f)} ${motsRS} ${Object.values(tr).join(" ")}`)) return false;
    return true;
  });
  const texteFiche = (f) => `${f.nomCommercial} ${f.metier} ${f.description} ${f.prestations} ${Object.values(traductionDe(f)).join(" ")}`;
  // Club Partenaires (3 déc. 2026) : un partenaire « mis en avant » passe en tête des partenaires jusqu'à sa date de fin
  const jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
  return trierAvecPriorite(liste, { priorite, direct: (f) => !sansAccents(t) || correspondDirect(t, texteFiche(f)), avant: (f) => !!f.avantJusqua && f.avantJusqua >= jour });
}
// Villes proposees dans la recherche (celles des fiches publiees)
// villes d'une fiche, en français quand le pro les a écrites en hébreu et qu'une traduction existe
const villesFr = (f) => traductionDe(f).villes || f.villes || "";
export function villesDesFiches(fiches) {
  const s = new Map();
  for (const f of fiches || []) for (const v of String(villesFr(f)).split(/[,;/]/)) {
    const n = v.trim();
    if (n && !s.has(sansAccents(n))) s.set(sansAccents(n), n);
  }
  return [...s.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

/* ---------- Contact (WhatsApp) ----------
   25 nov. 2026, 20h23 (Rebecca) : Chabbat et fetes ne bloquent que Rebecca Services ; un pro independant fait comme il
   veut. lienContactPro garde le parametre « fermeture » pour un pro qui choisirait de fermer (non utilise par defaut). */
const versInternational = (t) => String(t || "").replace(/\D/g, "").replace(/^0/, "972");
export function messageContactPro(fiche, { rdv = false } = {}) {
  return `Bonjour ${fiche.nomCommercial}, je vous contacte depuis l'annuaire Rebecca Services.${rdv ? "\nJe souhaite prendre rendez-vous pour : " : "\nMa demande : "}`;
}
export function lienContactPro(fiche, fermeture = null, options = {}) {
  if (fermeture) return { lien: "", message: `Les demandes ne sont pas envoyées pendant ${fermeture.label || "Chabbat et les fêtes"}. Revenez après la réouverture${fermeture.reprise ? ` (${fermeture.reprise.date} à ${fermeture.reprise.heure})` : ""}.` };
  const n = versInternational(fiche.whatsapp || fiche.telephone);
  if (n.length < 11) return { lien: "", message: "Ce professionnel n'a pas laissé de numéro public." };
  return { lien: `https://wa.me/${n}?text=${encodeURIComponent(options.texte || messageContactPro(fiche, options))}`, message: "" };
}

/* ---------- Inscription par le pro lui-meme ---------- */
export const inscriptionVide = () => ({
  nomCommercial: "", prenom: "", nom: "", categorie: "", metier: "", description: "", prestations: "", tarifs: "",
  villes: "", zone: "", langues: ["Français"], horaires: "", telephone: "", whatsapp: "", whatsappPublic: true, email: "",
  osek: "", formule: "referencement", conditions: false, independant: false, instagram: "", facebook: "", tiktok: "", siteWeb: "", parrain: "",
});
export function erreursInscription(f) {
  const e = erreursDossier(normaliserDossier(f));
  if (!f.prenom || !f.nom) e.prenom = "Prénom et nom obligatoires.";
  if (!f.description || String(f.description).trim().length < 20) e.description = "Présentez votre activité (20 caractères minimum).";
  // 4 déc. 2026, 13 h 01 (Rebecca) : osek FACULTATIF pour toutes les formules, gratuites ou payantes (remplace la
  // décision du 3 déc.) : le pro encaisse ses propres clientes ; Rebecca déclare ce qu'elle facture. S'il est donné,
  // il doit compter 6 à 10 chiffres (contrôle de erreursDossier). Il reste demandé pour le badge « Partenaire vérifié ».
  if (!f.independant) e.independant = "Cochez cette case pour continuer.";
  if (!f.conditions) e.conditions = "Acceptez les conditions pour continuer.";
  return e;
}
// La candidature devient un dossier « soumis » (jamais publie sans la decision de Rebecca)
export function candidatureVersDossier(f, quandMs = Date.now()) {
  const d = normaliserDossier({ ...f, id: nouvelIdPro(), statut: "soumis", actif: false, badge: false, source: "inscription", creeLeMs: quandMs, majLeMs: quandMs });
  return ajouterJournal(d, "Inscription reçue depuis le site", quandMs);
}
// Tant que les regles v37 ne sont pas publiees : le dossier part a Rebecca par WhatsApp (rien n'est perdu)
export function messageInscriptionWhatsApp(f, categories) {
  const lignes = [
    "Bonjour Rebecca, je souhaite rejoindre l'annuaire des professionnels partenaires.",
    "",
    `Nom commercial : ${f.nomCommercial}`,
    `Nom : ${f.prenom} ${f.nom}`,
    `Métier : ${nomCategorie(categories, f.categorie)}${f.metier ? " — " + f.metier : ""}`,
    `Villes : ${f.villes}${f.zone ? " · zone : " + f.zone : ""}`,
    `Langues : ${(f.langues || []).join(", ")}`,
    `Osek : ${f.osek || "non renseigné"}`,
    `Téléphone : ${f.telephone || "-"} · WhatsApp : ${f.whatsapp || "-"}${f.email ? " · " + f.email : ""}`,
    ...(f.instagram || f.facebook || f.tiktok || f.siteWeb ? [`Réseaux : ${[f.instagram && "Instagram " + f.instagram, f.facebook && "Facebook " + f.facebook, f.tiktok && "TikTok " + f.tiktok, f.siteWeb && "Site " + f.siteWeb].filter(Boolean).join(" · ")}`] : []),
    `Formule souhaitée : ${libelleFormule(f.formule)}`,
    ...(f.parrain ? [`Code de parrainage : ${f.parrain}`] : []),
    "",
    `Présentation : ${f.description}`,
    f.prestations ? `Prestations : ${f.prestations}` : "",
    f.tarifs ? `Tarifs : ${f.tarifs}` : "",
    f.horaires ? `Horaires : ${f.horaires}` : "",
    "",
    "Je suis un professionnel indépendant et j'accepte les conditions de l'annuaire.",
    "Je vous envoie mes justificatifs (identité, osek, assurance) en photo ici.",
  ];
  return lignes.filter((l, i, t) => l !== "" || t[i - 1] !== "").join("\n");
}

export const CONDITIONS_ANNUAIRE = [
  "Je suis un professionnel indépendant : je réalise moi-même mes prestations, sous ma seule responsabilité.",
  "Rebecca Services publie ma fiche dans son annuaire ; elle ne réalise pas mes prestations et n'encaisse pas leur prix.",
  "Ma fiche n'est publiée qu'après validation par Rebecca Services, qui peut la modifier, la suspendre ou la retirer.",
  "Les informations et justificatifs que je fournis sont exacts ; je préviens si un document expire ou change.",
  "Le label « Partenaire vérifié » signifie que des documents ont été contrôlés : ce n'est pas une garantie de résultat.",
  "Chaque professionnel décide lui-même s'il travaille pendant Chabbat et les fêtes juives.",
  "Le Référencement est gratuit au lancement. Les formules Vitrine, Business et Pack Pro sont payantes, sur devis.",
];

// Une inscription recue en ligne n'est JAMAIS publiee telle quelle : nouvel identifiant, statut « soumis »,
// hors annuaire, sans badge ni justificatif coche (on ne fait pas confiance a ce qui vient du site)
export function importerCandidature(d, quandMs = Date.now()) {
  const x = normaliserDossier(d);
  return ajouterJournal({ ...x, id: nouvelIdPro(), statut: "soumis", actif: false, badge: false, justificatifs: {}, journal: [], notePrivee: "", source: "inscription", creeLeMs: x.creeLeMs || quandMs, majLeMs: quandMs }, "Inscription reçue depuis le site", quandMs);
}

// Lien de l'espace pro (#/admin?pro=CODE) et lecture du code dans l'adresse
export const lienEspacePro = (code, origine = "https://rebeccaservices.com") => `${origine}/#/admin?pro=${code}`;
export function lireAccesPro(hash) {
  const m = /[?&]pro=([A-Za-z0-9]{12,40})/.exec(hash || "");
  return m ? m[1] : "";
}
export function messageInvitationPro(d, lien) {
  return [
    `Bonjour ${d.prenom || d.nomCommercial}, c'est Rebecca de Rebecca Services.`,
    "Voici le lien de votre espace professionnel (agenda, rendez-vous, demandes de vos clientes) :",
    lien,
    `Connectez-vous avec l'adresse ${d.compteEmail} (Google ou e-mail et mot de passe), puis touchez « Lier mon espace pro ».`,
    "Astuce : sur iPhone, Partager → « Sur l'écran d'accueil » pour l'avoir comme une application.",
    "🎨 Dans votre espace, l'onglet « Mes visuels » crée vos publications et stories avec le QR code de votre fiche : vos clientes scannent et réservent directement.",
  ].join("\n");
}

// 26 nov. 2026 (Rebecca) : ses propres activités dans l'annuaire, avec la mention « Activité Rebecca Services »
// (RegenX déjà créée par elle). Fiches prêtes, sans tarifs (renvoi au site), modifiables ensuite dans l'admin.
const RS_COMMUN = { prenom: "Rebecca", nom: "Perez", villes: "Netanya", zone: "Netanya et alentours – sur rendez-vous", langues: ["Français"], horaires: "Du dimanche au vendredi sur rendez-vous. Fermé Chabbat et fêtes juives.", telephone: "0547380193", whatsapp: "0547380193", whatsappPublic: true, osek: "329612337", tarifs: "Voir les prestations et réserver sur rebeccaservices.com", siteWeb: "https://rebeccaservices.com", instagram: "rebecca_services", formule: "referencement", activiteRS: true };
export const ACTIVITES_RS_FICHES = [
  { nomCommercial: "Nails Prestige", categorie: "beaute", metier: "Onglerie – semi-permanent, extensions, nail art", description: "Onglerie à Netanya : pose de semi-permanent, extensions, nail art et soins des mains, dans un cadre soigné et sur rendez-vous.", prestations: "• Semi-permanent mains et pieds\n• Extensions et remplissage\n• Nail art\n• Soins des mains" },
  { nomCommercial: "Prestige Hair", categorie: "beaute", metier: "Coiffure femme – coupe, couleur, coiffure de mariée", description: "Près de 30 ans d'expérience en coiffure : coupe, couleur, brushing et coiffures de soirée ou de mariée, sur rendez-vous à Netanya.", prestations: "• Coupe et brushing\n• Couleur\n• Coiffure de soirée\n• Coiffure de mariée" },
  { nomCommercial: "Prestige Slim & Lift", categorie: "beaute", metier: "Soins minceur et raffermissement", description: "Soins esthétiques minceur et raffermissement (radiofréquence, cavitation, anti-cellulite), approche non médicale, sur rendez-vous à Netanya.", prestations: "• Radiofréquence\n• Cavitation\n• Soins anti-cellulite\n• Programmes en plusieurs séances" },
  { nomCommercial: "Boutique Epoxy", categorie: "creations", metier: "Créations personnalisées en résine", description: "Créations en résine faites main et personnalisées : décoration, rangement, objets de Chabbat et de fêtes, lampes, bougies, cadeaux.", prestations: "• Décoration personnalisée\n• Objets de Chabbat et de fêtes\n• Lampes et bougies\n• Cadeaux sur mesure", zone: "Tout Israël – livraison possible" },
  { nomCommercial: "Digital & Applications", categorie: "digital", metier: "Création de sites web et d'applications pour professionnels", description: "Création de sites et d'applications pour les professionnels : page vitrine, espace de gestion, agenda en ligne, réservation et suivi des clients.", prestations: "• Page vitrine\n• Site Business avec espace administrateur\n• Pack Pro : agenda, fichier clients, rappels\n• Maintenance", zone: "Tout Israël – à distance" },
  // 3 déc. 2026 (feuille de route, point 5) : Transport et Coursier de Rebecca Services dans l'annuaire
  { nomCommercial: "Transport privé – Rebecca Services", categorie: "autres", metier: "Transport privé, aéroport Ben Gourion, Hatan & Kala, mise à disposition", description: "Transport de personnes au départ de Netanya, partout en Israël : trajets simples ou aller-retour, aéroport Ben Gourion, voiture des mariés, mise à disposition. Le prix s'affiche avant la réservation sur rebeccaservices.com.", prestations: "• Transport privé\n• Aéroport Ben Gourion\n• Hatan & Kala\n• Mise à disposition\n• Ramassage scolaire", zone: "Netanya – partout en Israël selon les disponibilités", horaires: "Du dimanche au vendredi. Fermé Chabbat et fêtes juives." },
  { nomCommercial: "Coursier & Livraison – Rebecca Services", categorie: "coursiers", metier: "Coursier, livraison, courses et achats, petits déménagements", description: "Je récupère et je livre pour vous : colis, clés, documents, courses et petits déménagements, au départ de Netanya, partout en Israël. Le prix s'affiche tout de suite sur rebeccaservices.com.", prestations: "• Livraison de colis, clés, documents\n• Courses et achats\n• Petits déménagements\n• Longue distance : Express, Standard ou Économique", zone: "Netanya – partout en Israël selon les disponibilités", horaires: "Du dimanche au vendredi. Fermé Chabbat et fêtes juives." },
].map((a) => ({ ...RS_COMMUN, ...a }));
// Les fiches d'activités encore absentes (comparées au nom commercial)
export const activitesRSManquantes = (dossiers) => ACTIVITES_RS_FICHES.filter((a) => !(dossiers || []).some((d) => sansAccents(d.nomCommercial) === sansAccents(a.nomCommercial)));

/* ---------- 3 déc. 2026, 19 h 03 (décisions de Rebecca) : droits de l'espace pro ----------
   Formule et modules = ceux du dossier (Rebecca seule). Le pro ne peut jamais les changer.
   - agenda : Pack Pro, ou Business avec le module « Agenda et rendez-vous » (fonction payante) ;
   - edition : Business (espace de gestion : prix, photos, prestations, descriptions, horaires modifiables soi-même) ;
   - catalogue : module « Catalogue et commandes ». adresse / pageId : sa vitrine publiée (pour ses photos et sa page). */
export function droitsEspacePro(dossier, page = null) {
  const d = normaliserDossier(dossier || {});
  const actif = d.statut === "accepte" && !d.demo;
  // Édition autonome de la vitrine : Business et Pack Pro (décision de Rebecca du 4 déc.)
  const edition = actif && (d.formule === "business" || d.formule === "packpro");
  return {
    agenda: actif && formuleAvecAgenda(d.formule, d.modules),
    edition: !!(edition && page && page.adresse && page.statut === "publiee"),
    catalogue: edition && d.formule === "business" && (d.modules || []).includes("catalogue"),
    adresse: page && page.statut === "publiee" ? page.adresse : "",
    pageId: page && page.statut === "publiee" ? page.id : "",
    formule: d.formule,
  };
}
export const memesDroits = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});

// Vue commerciale de l'annuaire (pour Jérémy et l'équipe commerciale) : coordonnées et suivi commercial, JAMAIS
// l'osek, les justificatifs, la note privée, le journal ni les montants des abonnements.
export function vueCommerciale(dossiers) {
  return (dossiers || []).map(normaliserDossier).filter((d) => d.id && !d.demo && d.statut !== "refuse").map((d) => ({
    id: d.id, nomCommercial: d.nomCommercial, prenom: d.prenom, nom: d.nom, categorie: d.categorie, metier: d.metier,
    villes: d.villes, zone: d.zone, telephone: d.telephone, whatsapp: d.whatsapp, email: d.email, instagram: d.instagram,
    facebook: d.facebook, tiktok: d.tiktok, siteWeb: d.siteWeb, siteDigital: d.siteDigital, formule: d.formule, interets: d.interets,
    statut: d.statut, actif: d.actif, source: d.source, activiteRS: d.activiteRS, creeLeMs: d.creeLeMs,
  }));
}

// 7 déc. 2026 (Rebecca : « un bouton sur la fiche Client du répertoire qui envoie le message pour s'inscrire dans
// l'annuaire ») : invitation WhatsApp pour une cliente que Rebecca sait professionnelle, reprise du message envoyé
// à Caroline (Royal Street 26). Prix de la Vitrine lus dans la grille Digital (Réglages), jamais écrits ici.
export const LIEN_INSCRIPTION_PRO = "https://rebeccaservices.com/#/pro?s=whatsapp";
export function prenomDe(nom = "") {
  return String(nom || "").trim().split(/\s+/)[0] || "";
}
export function messageInvitationAnnuaire({ nom = "", vitrine = {} } = {}) {
  const prenom = prenomDe(nom);
  const creation = Number(vitrine.creation);
  const mois = Number(vitrine.mois);
  const prix = creation > 0 && mois > 0 ? `, la création est à ${creation} ₪, puis ${mois} ₪ par mois` : "";
  return [
    `${prenom ? `Coucou ${prenom}` : "Coucou"} ❤️`,
    "",
    `Voici le lien direct pour t'inscrire dans l'annuaire des professionnels : ${LIEN_INSCRIPTION_PRO}`,
    "",
    "⚠️ C'est un formulaire à part, différent du compte client du site.",
    "",
    "Choisis la formule « Référencement », c'est entièrement gratuit et sans engagement.",
    "",
    `Si tu souhaites ensuite avoir ta propre vitrine personnalisée, avec tes prestations, tes photos, tes réseaux sociaux et tes coordonnées${prix}.`,
    "",
    "Cela te permettra de gagner en visibilité, de présenter ton univers et de toucher une nouvelle clientèle.",
    "",
    "Commence déjà par le référencement gratuit et je m'occuperai de valider ta fiche. 😘",
  ].join("\n");
}
