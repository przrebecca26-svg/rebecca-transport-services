// TOURNÉES GROUPÉES (4 déc. 2026, point 14) — règles pures, testées dans tests/tourneesGroupees.test.mjs
// Une tournée regroupe les colis de plusieurs clients (particuliers, boutiques, pros, restaurants) vers un même
// secteur, un jour donné. Rebecca la prépare, voit sa rentabilité entière (recettes, km, temps, coût, gain par heure)
// et la VALIDE À LA MAIN : jamais de départ automatique. Chaque colis garde son propre suivi : prévu, livré,
// non livré, à repasser, passé en Express. Les tournées sont rangées dans admin/tourneesGroupees (Rebecca seule) ;
// le client voit seulement, sur sa demande, la tournée dans laquelle part son colis et son état.
import { DEPART_ACTIVITE, trajetACalculer } from "../services.js";
import { kmEntre, meilleurOrdre } from "./coursesGroupees.js";
import { ETUDE_DEFAUT, couleurHeure } from "./etudePrix.js";

export const STATUTS_TOURNEE = [
  { v: "preparation", l: "En préparation" },
  { v: "validee", l: "Validée : départ confirmé" },
  { v: "en_cours", l: "En route" },
  { v: "terminee", l: "Terminée" },
  { v: "annulee", l: "Annulée" },
];
export const ETATS_COLIS = [
  { v: "prevu", l: "Prévu" },
  { v: "livre", l: "Livré" },
  { v: "non_livre", l: "Non livré" },
  { v: "a_repasser", l: "À repasser" },
  { v: "express", l: "Passé en Express" },
];
export const libelleStatutTournee = (v) => (STATUTS_TOURNEE.find((x) => x.v === v) || { l: v }).l;
export const libelleEtatColis = (v) => (ETATS_COLIS.find((x) => x.v === v) || { l: v }).l;
// Services dont on transporte un objet (pas des personnes)
export const SERVICES_COLIS = ["livraison", "courses", "demenagement"];
export const VITESSE_ROUTE_KMH = 70; // trajet hors ville (Netanya → secteur)

const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const sansAccent = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const statutDe = (d) => sansAccent(d && d.statut);
const ACTIFS = ["preparation", "validee", "en_cours"];
const ok = (p) => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon);

// Prix retenu d'une demande : prix final, sinon prix estimé, sinon bas de l'estimation indicative (Eilat)
export function prixColis(d = {}) {
  if (typeof d.prixFinal === "number") return d.prixFinal;
  if (typeof d.prixEstime === "number") return d.prixEstime;
  const e = String((d.details || {}).estimationIndicative || "").split("-")[0];
  return n(e);
}
// Ville d'arrivée lue dans l'adresse (« Rager 10, Beer Sheva, Israël » → « Beer Sheva »)
export function villeDe(adresse) {
  const parts = String((adresse && (adresse.label || adresse.adresse)) || adresse || "").split(",").map((x) => x.trim()).filter(Boolean);
  const utiles = parts.filter((p) => !/^(isra[eë]l|ישראל|\d{5,7})$/i.test(p) && !/^\d/.test(p));
  return utiles.length ? utiles[utiles.length - 1] : "";
}
// Secteur d'un colis : ville d'arrivée + distance depuis Netanya
export function secteurDe(d) {
  const t = trajetACalculer(d.service, d.details || {});
  if (!t) return null;
  const km = Math.round(kmEntre(DEPART_ACTIVITE, t.arrivee));
  return { ville: villeDe(t.arrivee) || `≈ ${km} km`, km, arrivee: t.arrivee, depart: t.depart };
}
// Colis qui peuvent entrer dans une tournée : objets (pas des personnes), en attente ou acceptés, formule
// Économique ou Standard (ou longue distance), avec des adresses localisées, pas déjà dans une tournée active
export function candidats(demandes = [], tournees = []) {
  // déjà dans une tournée active, ou déjà livré par une tournée (même terminée) ; un colis « non livré » ou « à repasser »
  // d'une tournée terminée redevient disponible pour la suivante
  const pris = new Set([
    ...tournees.filter((t) => ACTIFS.includes(t.statut)).flatMap((t) => t.colis.filter((c) => c.etat !== "express").map((c) => c.demandeId)),
    ...tournees.flatMap((t) => t.colis.filter((c) => c.etat === "livre").map((c) => c.demandeId)),
  ]);
  return demandes.filter((d) => {
    if (!d || !d.id || pris.has(d.id) || !SERVICES_COLIS.includes(d.service)) return false;
    if (!["en attente", "acceptee"].includes(statutDe(d))) return false;
    const f = (d.details || {}).formuleLD;
    if (f === "express") return false;
    return !!secteurDe(d);
  });
}
// Regroupement par secteur (ville d'arrivée), les plus remplis d'abord
export function grouperParSecteur(cands = []) {
  const par = new Map();
  for (const d of cands) {
    const s = secteurDe(d);
    if (!s) continue;
    const cle = sansAccent(s.ville);
    if (!par.has(cle)) par.set(cle, { secteur: s.ville, km: s.km, demandes: [], recettes: 0 });
    const g = par.get(cle);
    g.demandes.push(d);
    g.recettes += prixColis(d);
    g.km = Math.max(g.km, s.km);
  }
  return [...par.values()].sort((a, b) => b.demandes.length - a.demandes.length || b.recettes - a.recettes);
}

export function nouvelleTournee({ id, secteur, date, demandeIds = [], seuilMinimum = null }) {
  return normaliserTournee({ id, secteur, date, statut: "preparation", colis: demandeIds.map((demandeId) => ({ demandeId, etat: "prevu" })), seuilMinimum });
}
export function normaliserTournee(t = {}) {
  const v = t || {};
  const colis = (Array.isArray(v.colis) ? v.colis : [])
    .filter((c) => c && typeof c.demandeId === "string" && c.demandeId)
    .map((c) => ({ demandeId: c.demandeId.slice(0, 60), etat: ETATS_COLIS.some((e) => e.v === c.etat) ? c.etat : "prevu", motif: String(c.motif || "").slice(0, 200), le: String(c.le || "").slice(0, 10) }));
  return {
    id: String(v.id || "").slice(0, 40),
    secteur: String(v.secteur || "").slice(0, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(v.date || "")) ? v.date : "",
    statut: STATUTS_TOURNEE.some((s) => s.v === v.statut) ? v.statut : "preparation",
    colis,
    seuilMinimum: Number.isFinite(Number(v.seuilMinimum)) && v.seuilMinimum !== null && v.seuilMinimum !== "" ? Math.max(0, Math.round(Number(v.seuilMinimum))) : null,
    valideeLe: String(v.valideeLe || "").slice(0, 25),
    termineeLe: String(v.termineeLe || "").slice(0, 25),
    validationForcee: !!v.validationForcee,
    note: String(v.note || "").slice(0, 500),
  };
}
export const lireTournees = (json) => {
  try { return (JSON.parse(json || "[]") || []).map(normaliserTournee).filter((t) => t.id); } catch { return []; }
};

// Plan et rentabilité de la tournée entière : départ Netanya, collectes et livraisons dans le meilleur ordre
// (récupérer avant de déposer), retour à Netanya. Les colis passés en Express ne comptent plus.
export function planTournee(t, demandes = [], p = ETUDE_DEFAUT) {
  const parId = new Map(demandes.map((d) => [d.id, d]));
  const actifs = t.colis.filter((c) => c.etat !== "express" && parId.has(c.demandeId));
  const arrets = [];
  for (const c of actifs) {
    const d = parId.get(c.demandeId);
    const tr = trajetACalculer(d.service, d.details || {});
    if (!tr || !ok(tr.depart) || !ok(tr.arrivee)) continue;
    const memeDepart = kmEntre(DEPART_ACTIVITE, tr.depart) < 1;
    if (!memeDepart) arrets.push({ id: d.id + ":prendre", demande: d.id, sorte: "prendre", lieu: tr.depart, nom: d.nom || "" });
    arrets.push({ id: d.id + ":deposer", demande: d.id, sorte: "deposer", lieu: tr.arrivee, nom: d.nom || "" });
  }
  const o = meilleurOrdre(arrets, DEPART_ACTIVITE);
  const dernier = o.ordre.length ? o.ordre[o.ordre.length - 1].lieu : DEPART_ACTIVITE;
  const kmTotal = Math.round(o.km + kmEntre(dernier, DEPART_ACTIVITE));
  const remises = o.ordre.length;
  const minTotal = Math.round((kmTotal / VITESSE_ROUTE_KMH) * 60 + remises * n(p.minutesManutention || 10));
  const cout = Math.round(kmTotal * n(p.coutKm || 1.3));
  const recettes = Math.round(actifs.reduce((s, c) => s + prixColis(parId.get(c.demandeId)), 0));
  const gain = recettes - cout;
  const heures = minTotal / 60;
  const parHeure = heures > 0 ? Math.round(gain / heures) : null;
  // Seuil : celui fixé par Rebecca pour cette tournée, sinon le minimum rentable (coût + 40 ₪ par heure)
  const seuilCalcule = Math.round(cout + n(p.seuilHeure || 40) * heures);
  const seuil = t.seuilMinimum != null ? t.seuilMinimum : seuilCalcule;
  return {
    ordre: o.ordre, kmTotal, minTotal, cout, recettes, gain, parHeure, couleur: couleurHeure(parHeure),
    colis: actifs.length, seuil, seuilCalcule, rentable: recettes >= seuil && actifs.length > 0, manque: Math.max(0, seuil - recettes),
  };
}

// Validation MANUELLE : refusée si la tournée est vide ; si elle n'est pas rentable, il faut confirmer (forcer)
export function validerTournee(t, plan, { forcer = false, maintenant = "" } = {}) {
  if (t.statut !== "preparation") return { erreur: "Seule une tournée en préparation peut être validée." };
  if (!plan || plan.colis === 0) return { erreur: "Ajoutez au moins un colis avant de valider." };
  if (!t.date) return { erreur: "Choisissez la date de la tournée." };
  if (!plan.rentable && !forcer) return { aConfirmer: `Tournée pas encore rentable : ${plan.recettes} ₪ de recettes pour un seuil de ${plan.seuil} ₪ (il manque ${plan.manque} ₪). Valider quand même ?` };
  return { tournee: { ...t, statut: "validee", valideeLe: maintenant, validationForcee: !plan.rentable } };
}
export function changerStatut(t, statut, maintenant = "") {
  const permis = { preparation: ["annulee"], validee: ["en_cours", "preparation", "annulee"], en_cours: ["terminee"], terminee: [], annulee: [] };
  if (!(permis[t.statut] || []).includes(statut)) return { erreur: `Passage impossible : ${libelleStatutTournee(t.statut)} → ${libelleStatutTournee(statut)}.` };
  if (statut === "terminee" && t.colis.some((c) => c.etat === "prevu")) return { erreur: "Indiquez d'abord l'état de chaque colis (livré, non livré, à repasser)." };
  return { tournee: { ...t, statut, ...(statut === "terminee" ? { termineeLe: maintenant } : {}) } };
}
export function ajouterColis(t, demandeId) {
  if (!["preparation", "validee"].includes(t.statut)) return { erreur: "On ajoute un colis seulement avant le départ." };
  if (t.colis.some((c) => c.demandeId === demandeId)) return { erreur: "Ce colis est déjà dans la tournée." };
  return { tournee: { ...t, colis: [...t.colis, { demandeId, etat: "prevu", motif: "", le: "" }] } };
}
export function retirerColis(t, demandeId) {
  if (!["preparation", "validee"].includes(t.statut)) return { erreur: "On retire un colis seulement avant le départ." };
  return { tournee: { ...t, colis: t.colis.filter((c) => c.demandeId !== demandeId) } };
}
// État d'un colis : livré / non livré / à repasser pendant la tournée ; Express possible avant ou pendant
export function changerEtatColis(t, demandeId, etat, { motif = "", jour = "" } = {}) {
  const c = t.colis.find((x) => x.demandeId === demandeId);
  if (!c) return { erreur: "Colis introuvable dans cette tournée." };
  if (!ETATS_COLIS.some((e) => e.v === etat)) return { erreur: "État inconnu." };
  if (["livre", "non_livre", "a_repasser"].includes(etat) && t.statut !== "en_cours") return { erreur: "La tournée doit être en route pour noter une livraison." };
  if (etat === "express" && ["terminee", "annulee"].includes(t.statut)) return { erreur: "Tournée close." };
  if (etat === "non_livre" && !String(motif).trim()) return { erreur: "Indiquez pourquoi le colis n'a pas été livré." };
  return { tournee: { ...t, colis: t.colis.map((x) => (x.demandeId === demandeId ? { ...x, etat, motif: String(motif).slice(0, 200), le: jour } : x)) } };
}
// Bilan financier : recettes des colis livrés, coût réel de la tournée (km du plan), gain, colis par état
export function bilanTournee(t, demandes = [], p = ETUDE_DEFAUT) {
  const parId = new Map(demandes.map((d) => [d.id, d]));
  const plan = planTournee(t, demandes, p);
  const parEtat = Object.fromEntries(ETATS_COLIS.map((e) => [e.v, t.colis.filter((c) => c.etat === e.v).length]));
  const recettesLivrees = Math.round(t.colis.filter((c) => c.etat === "livre" && parId.has(c.demandeId)).reduce((s, c) => s + prixColis(parId.get(c.demandeId)), 0));
  const gain = recettesLivrees - plan.cout;
  const parHeure = plan.minTotal > 0 ? Math.round(gain / (plan.minTotal / 60)) : null;
  return { parEtat, recettesPrevues: plan.recettes, recettesLivrees, cout: plan.cout, kmTotal: plan.kmTotal, minTotal: plan.minTotal, gain, parHeure, couleur: couleurHeure(parHeure) };
}
// Ce que le client voit sur sa demande (champ tourneeGroupee)
export function infoClient(t, demandeId) {
  const c = t.colis.find((x) => x.demandeId === demandeId);
  if (!c || t.statut === "annulee" || c.etat === "express") return null;
  return { id: t.id, secteur: t.secteur, date: t.date, statut: t.statut, etat: c.etat };
}
export function texteClient(info) {
  if (!info) return "";
  const date = info.date ? info.date.split("-").reverse().join("/") : "date à confirmer";
  if (info.etat === "livre") return `📦 Livré lors de la tournée du ${date} (${info.secteur}).`;
  if (info.etat === "non_livre") return `📦 Tournée du ${date} : livraison pas encore réussie, Rebecca vous recontacte.`;
  if (info.etat === "a_repasser") return `📦 Tournée du ${date} : nouveau passage prévu, Rebecca vous confirme la date.`;
  if (info.statut === "en_cours") return `📦 En route : tournée groupée vers ${info.secteur}, aujourd'hui.`;
  if (info.statut === "validee") return `📦 Départ confirmé : tournée groupée vers ${info.secteur} le ${date}.`;
  return `📦 Votre colis est prévu dans la prochaine tournée groupée vers ${info.secteur} (date à confirmer par Rebecca).`;
}
// Messages WhatsApp prêts (jamais envoyés tout seuls)
export function messageClient(sorte, d, t, lienSuivi = "") {
  const prenom = String((d && d.nom) || "").split(" ")[0];
  const date = t.date ? t.date.split("-").reverse().join("/") : "";
  const debut = `Bonjour${prenom ? " " + prenom : ""},`;
  const suivi = lienSuivi ? `\nSuivre votre colis à tout moment : ${lienSuivi}\n` : " ";
  if (sorte === "inscrit") return `${debut} votre envoi vers ${t.secteur} partira dans ma prochaine tournée groupée${date ? ` (prévue le ${date})` : ""}. Je vous confirme le départ dès que la tournée est complète.${suivi}Rebecca`;
  if (sorte === "depart") return `${debut} c'est confirmé : votre envoi part dans la tournée groupée vers ${t.secteur} le ${date}. Je vous préviens à la livraison.${suivi}Rebecca`;
  if (sorte === "livre") return `${debut} votre envoi a bien été livré aujourd'hui. Merci pour votre confiance ! Rebecca`;
  if (sorte === "non_livre") return `${debut} je suis passée aujourd'hui mais la livraison n'a pas pu se faire. Pouvez-vous me dire quand repasser ? Rebecca`;
  return "";
}
export const idTournee = (maintenantMs = Date.now()) => "t" + maintenantMs.toString(36);


/* ---------- Suivi de colis par lien, sans compte (4 déc. 2026, suggestion 4 validée) ----------
   Chaque colis d'une tournée reçoit un code secret (20 caractères) gardé sur la demande ; la page publique
   #/colis/CODE lit seulement suiviColis/CODE : prénom, secteur, date, étape. Rien d'autre (ni adresse, ni prix). */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
export function codeSuivi(alea = Math.random) {
  let c = "";
  for (let i = 0; i < 20; i++) c += ALPHA[Math.floor(alea() * ALPHA.length) % ALPHA.length];
  return c;
}
export const lireLienColis = (hash) => (/^#\/colis\/([A-Za-z0-9]{20})$/.exec(String(hash || "")) || [])[1] || "";
export const lienSuiviColis = (code, origine = "https://rebeccaservices.com") => (code ? `${origine}/#/colis/${code}` : "");
// Étapes affichées au client (frise)
export const ETAPES_SUIVI = ["Prévu", "Départ confirmé", "En route", "Livré"];
export function etapeSuivi(info) {
  if (!info) return -1;
  if (info.etat === "livre") return 3;
  if (info.statut === "en_cours") return 2;
  if (info.statut === "validee") return 1;
  return 0;
}
// Document public : le strict nécessaire
export function ficheSuiviPublique(info, d) {
  if (!info) return null;
  return {
    prenom: String((d && d.nom) || "").trim().split(/\s+/)[0].slice(0, 40),
    secteur: String(info.secteur || "").slice(0, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(info.date || "") ? info.date : "",
    etape: etapeSuivi(info),
    texte: texteClient(info).slice(0, 200),
  };
}
