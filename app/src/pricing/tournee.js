// MA TOURNEE SCOLAIRE - regles pures (aucun acces internet ni base de donnees) - Rebecca Services
// 12 nov. 2026, demande de Rebecca : noter ses trajets fixes d'ecole (sa fille, les enfants qu'elle emmene deja),
// et savoir, quand une cliente demande un devis, si les nouveaux trajets RENTRENT dans sa tournee.
// - un trajet fixe = prendre des enfants a un endroit et les deposer a un autre, certains jours, a une heure ;
//   « matin » : arriver a l'ecole au plus tard a une heure (et, si besoin, prendre les enfants a partir d'une heure) ;
//   « sortie » : recuperer les enfants a l'heure de sortie ;
// - l'appli cherche le meilleur ordre des arrets : plusieurs enfants peuvent etre dans la voiture en meme temps ;
// - temps comptes (Reglages -> Tarifs) : temps de route reel + marge de route a chaque deplacement + temps d'arret
//   pour faire monter ou descendre les enfants ; retard maximum accepte a une sortie d'ecole ; places dans la voiture ;
// - reponse par jour : possible, serre (un peu de retard a une sortie) ou impossible (avec l'arret qui coince).
// - avec le domicile de Rebecca (enregistre dans sa base privee) : chaque moment de la journee part de la maison et
//   y revient ; entre deux moments, retour a la maison seulement s'il reste assez de temps libre (30 min), sinon
//   elle enchaine directement ; le meilleur ordre est celui qui fait le moins de route, maison comprise ;
// Rien n'est bloque : c'est Rebecca qui decide. Les noms et adresses des enfants ne sont JAMAIS ecrits dans le
// programme (le code est public) : ils sont enregistres dans la base privee de Rebecca (document admin/tournee).

import { TARIFS } from "./config.js";
import { routeSelonHeure } from "./circulation.js";
import { ajouterJours, vacancesDuJour } from "./calendrier.js";
import { JOURS, finDuMois, nomEnfant, ecoleDe, heureDuJour } from "./ramassagePlanning.js";
import { TERMINAUX } from "./navigation.js";
import { detecterZone } from "./engine.js";

export { JOURS };
const HEURE_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const FENETRE_MATIN = 45; // matin sans heure de prise : on ne part pas plus de 45 min avant l'heure d'arrivee
const ECART_GROUPE = 60; // deux trajets a plus d'une heure d'ecart ne sont jamais faits ensemble
const MAX_ESSAIS = 60000; // nombre d'ordres essayes au maximum par moment de la journee (reponse rapide sur telephone)

export const enMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const enHeure = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}h${String(m % 60).padStart(2, "0")}`;
};
const adresseOk = (a) => !!(a && typeof a === "object" && String(a.label || "").trim() && typeof a.lat === "number" && typeof a.lon === "number");
export const cleLieu = (a) => (adresseOk(a) ? `${a.lat.toFixed(5)},${a.lon.toFixed(5)}` : "");
// Deux adresses a moins de 120 m = le meme endroit (ex. « Alexia » et l'adresse de sa fiche, meme immeuble)
const PROCHE_KM = 0.12;
export function proche(a, b) {
  if (!adresseOk(a) || !adresseOk(b)) return false;
  if (cleLieu(a) === cleLieu(b)) return true;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) < PROCHE_KM;
}
const lieuCourt = (a) => String((a && a.label) || "").split(",")[0];
const jourSemaine = (date) => {
  const [a, m, j] = date.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j, 12)).getUTCDay();
};

/* ---------- Un trajet de la tournee ---------- */

let compteur = 0;
export const nouvelId = () => `t${Date.now().toString(36)}${(compteur++).toString(36)}`;

export const trajetVide = (plus = {}) => ({
  id: nouvelId(),
  nom: "",
  type: "sortie", // "matin" (deposer a l'ecole) ou "sortie" (recuperer)
  places: 1, // nombre d'enfants dans la voiture pour ce trajet
  de: null, // ou je prends les enfants
  a: null, // ou je les depose
  heure: "", // matin : arriver au plus tard ; sortie : heure de sortie
  heurePrise: "", // matin seulement : prendre les enfants a partir de (facultatif)
  peutAttendre: false, // sortie seulement : l'enfant m'attend sans limite (pas de retard maximum)
  jours: JOURS.map((_, w) => ({ actif: w < 5, heure: "" })), // dimanche a jeudi par defaut
  du: "", // facultatif : trajet valable seulement entre deux dates (forfait d'une cliente)
  au: "",
  client: false,
  ...plus,
});

// Tournee de depart de Rebecca (12 nov. 2026) : les heures qu'elle a donnees ; noms et adresses a completer par elle.
export const tourneeDepart = () => [
  trajetVide({ id: "depart1", nom: "Ma fille (matin)", type: "matin", places: 1, heure: "08:00" }),
  trajetVide({ id: "depart2", nom: "Les 2 filles de mon amie (matin)", type: "matin", places: 2, heurePrise: "08:15", heure: "08:30" }),
  trajetVide({ id: "depart3", nom: "Les 2 filles de mon amie (sortie du Gan)", type: "sortie", places: 2, heure: "14:00" }),
  trajetVide({ id: "depart4", nom: "Ma fille (elle m'attend chez mon amie)", type: "sortie", places: 1, heure: "13:45", peutAttendre: true }),
];

export const heureTrajet = (r, w) => (r.jours[w] && r.jours[w].heure) || r.heure || "";

// MES LIEUX : Rebecca donne un nom a chaque adresse (Ecole Ouziel, Basket, Gan, Chez Alexia...). Ensuite elle ne
// voit plus que ces noms : pour choisir une adresse en un geste, et dans le deroule de sa journee.
// lieux = [{ nom, adresse }] enregistres dans sa base privee. Le domicile s'appelle toujours « Maison ».
export function nomDuLieu(adresse, domicile, lieux = []) {
  const cle = cleLieu(adresse);
  if (!cle) return "";
  if (cle === cleLieu(domicile)) return "Maison";
  const l = lieux.find((x) => cleLieu(x.adresse) === cle);
  return l ? l.nom : "";
}

// Donne ou change le nom d'une adresse (nom vide = on retire le nom)
export function nommerLieu(lieux, adresse, nom) {
  const cle = cleLieu(adresse);
  if (!cle) return lieux;
  const propre = String(nom || "").slice(0, 40);
  const autres = lieux.filter((x) => cleLieu(x.adresse) !== cle);
  return propre.trim() ? [...autres, { nom: propre, adresse }] : autres;
}

// Adresses a proposer en un geste : la maison, les lieux nommes, puis les adresses des trajets pas encore nommees
export function adressesConnues(domicile, trajets, lieux = []) {
  const vues = new Map();
  if (cleLieu(domicile)) vues.set(cleLieu(domicile), { nom: "Maison", adresse: domicile });
  for (const l of lieux) if (cleLieu(l.adresse) && l.nom.trim() && !vues.has(cleLieu(l.adresse))) vues.set(cleLieu(l.adresse), { nom: l.nom.trim(), adresse: l.adresse });
  for (const r of trajets) for (const x of [r.de, r.a]) if (cleLieu(x) && !vues.has(cleLieu(x))) vues.set(cleLieu(x), { nom: lieuCourt(x), adresse: x, sansNom: true });
  return [...vues.values()];
}

// Plusieurs enfants qui n'ont pas la meme adresse : un trajet par enfant, pour donner a chacun la sienne
// (pris ou deposes au meme endroit, ils restent un seul arret dans le calcul)
export function separerTrajet(r) {
  if (r.places < 2) return [r];
  return Array.from({ length: r.places }, (_, k) => ({ ...r, id: k === 0 ? r.id : nouvelId(), nom: `${r.nom || "Enfant"} - enfant ${k + 1}`.slice(0, 60), places: 1, jours: r.jours.map((j) => ({ ...j })) }));
}

// Le trajet retour d'un trajet : memes enfants, memes jours, adresses inversees ; l'heure reste a indiquer
export function trajetRetour(r) {
  const base = String(r.nom || "").replace(/\s*\((matin|aller|retour|sortie[^)]*)\)\s*$/i, "").trim();
  const versSortie = r.type === "matin";
  return trajetVide({
    nom: `${base || "Trajet"} (${versSortie ? "retour" : "aller"})`,
    type: versSortie ? "sortie" : "matin",
    places: r.places,
    de: r.a,
    a: r.de,
    jours: r.jours.map((j) => ({ actif: j.actif, heure: "" })),
    du: r.du,
    au: r.au,
    client: r.client,
  });
}

// Ce qui manque a un trajet pour entrer dans les calculs ("" = complet)
export function manqueTrajet(r) {
  if (!adresseOk(r.de)) return "adresse de prise à choisir dans la liste";
  if (!adresseOk(r.a)) return "adresse de dépose à choisir dans la liste";
  if (!r.jours.some((j) => j.actif)) return "aucun jour coché";
  for (let w = 0; w < JOURS.length; w++) {
    if (!r.jours[w].actif) continue;
    const h = heureTrajet(r, w);
    if (r.type === "sortie" && !HEURE_OK.test(h)) return `heure de sortie du ${JOURS[w].toLowerCase()} manquante`;
    if (r.type === "matin" && !HEURE_OK.test(h) && !HEURE_OK.test(r.heurePrise || "")) return "heure du matin manquante";
  }
  return "";
}

// Nettoie ce qui vient de la base (document admin/tournee, champ json) :
// { trajets: [...], forfaits: [{ id, nom, plan, routes, creeLe }], vacances: [{ nom, du, au }] }
const heureOk = (x) => (HEURE_OK.test(x || "") ? x : "");
const dateOk = (x) => (DATE_OK.test(x || "") ? x : "");
const adresseLue = (x) => (x && typeof x === "object" && typeof x.label === "string" ? { label: x.label.slice(0, 200), ...(typeof x.lat === "number" && typeof x.lon === "number" ? { lat: x.lat, lon: x.lon } : {}), ...(x.approx === true ? { approx: true } : {}) } : null);

export function lireTrajets(liste) {
  if (!Array.isArray(liste)) return [];
  return liste
    .filter((r) => r && typeof r === "object")
    .slice(0, 40)
    .map((r) => ({
      id: String(r.id || nouvelId()).slice(0, 40),
      nom: String(r.nom || "").slice(0, 60),
      type: r.type === "matin" ? "matin" : "sortie",
      places: Math.min(8, Math.max(1, Math.round(Number(r.places)) || 1)),
      de: adresseLue(r.de),
      a: adresseLue(r.a),
      heure: heureOk(r.heure),
      heurePrise: heureOk(r.heurePrise),
      peutAttendre: r.peutAttendre === true,
      jours: JOURS.map((_, w) => ({ actif: !!(r.jours && r.jours[w] && r.jours[w].actif), heure: heureOk(r.jours && r.jours[w] && r.jours[w].heure) })),
      du: dateOk(r.du),
      au: dateOk(r.au),
      client: r.client === true,
      ...(r.reste === true ? { reste: true } : {}), // 15 nov. 2026 : je reste sur place apres l'avoir depose
    }));
}

// DEVIS EN ATTENTE (12 nov. 2026, 15h11) : un devis de ramassage prepare par Rebecca est garde tant que la cliente
// n'a pas repondu, pour le retrouver, le rouvrir, le modifier ou le supprimer.
// devis = { id, nom, telephone (cliente), creeLe, total, message (envoye par WhatsApp), statut, plan, routes }
// statut : "attente" (envoye, pas de reponse) ou "refuse" ; un devis accepte sort de la liste et entre dans la tournee
export function lireDevis(liste) {
  if (!Array.isArray(liste)) return [];
  return liste
    .filter((d) => d && typeof d === "object" && d.plan && Array.isArray(d.plan.enfants))
    .slice(0, 60)
    .map((d) => ({
      id: String(d.id || nouvelId()).slice(0, 40),
      nom: String(d.nom || "").slice(0, 60),
      telephone: String(d.telephone || "").slice(0, 20),
      creeLe: dateOk(d.creeLe),
      total: d.total != null && Number.isFinite(Number(d.total)) ? Number(d.total) : null,
      message: String(d.message || "").slice(0, 3000),
      statut: d.statut === "refuse" ? "refuse" : d.statut === "annule" ? "annule" : "attente",
      // 15 nov. 2026 : moment d'arrivee du devis (priorite d'1 semaine, annulation automatique a 2 semaines)
      arriveeLe: typeof d.arriveeLe === "string" && !Number.isNaN(Date.parse(d.arriveeLe)) ? d.arriveeLe : "",
      plan: d.plan,
      routes: d.routes && typeof d.routes === "object" ? d.routes : {},
    }));
}

// Garde un devis (meme identifiant = il est remplace : on a rouvert puis modifie le meme devis)
export function garderDevis(doc, { id, nom, telephone, plan, routes, total, creeLe, message, arriveeLe }) {
  // Un devis deja garde garde son moment d'arrivee (sa priorite ne change pas quand on le modifie)
  const ancien = (doc.devis || []).find((d) => id && d.id === id);
  const arrivee = (ancien && ancien.arriveeLe) || arriveeLe || new Date().toISOString();
  const devis = { id: id || nouvelId(), nom: String(nom || "").trim().slice(0, 60) || "Cliente", telephone: String(telephone || "").trim().slice(0, 20), creeLe: creeLe || "", total: total == null ? null : total, message: String(message || "").slice(0, 3000), statut: "attente", arriveeLe: arrivee, plan, routes: routes || {} };
  const autres = (doc.devis || []).filter((d) => d.id !== devis.id);
  return { doc: { ...doc, devis: [devis, ...autres] }, id: devis.id };
}
export const retirerDevis = (doc, id) => ({ ...doc, devis: (doc.devis || []).filter((d) => d.id !== id) });
export const statutDevis = (doc, id, statut) => ({ ...doc, devis: (doc.devis || []).map((d) => (d.id === id ? { ...d, statut: statut === "refuse" ? "refuse" : statut === "annule" ? "annule" : "attente" } : d)) });

export function lireTournee(json) {
  let o;
  try {
    o = JSON.parse(json || "{}");
  } catch {
    o = {};
  }
  if (Array.isArray(o)) o = { trajets: o };
  if (!o || typeof o !== "object") o = {};
  const forfaits = (Array.isArray(o.forfaits) ? o.forfaits : [])
    .filter((f) => f && typeof f === "object" && f.plan && Array.isArray(f.plan.enfants) && f.routes && typeof f.routes === "object")
    .slice(0, 30)
    .map((f) => ({ id: String(f.id || nouvelId()).slice(0, 40), nom: String(f.nom || "").slice(0, 60), plan: f.plan, routes: f.routes, creeLe: dateOk(f.creeLe) }));
  const vacances = (Array.isArray(o.vacances) ? o.vacances : [])
    .filter((v) => v && dateOk(v.du))
    .slice(0, 40)
    .map((v) => ({ nom: String(v.nom || "").slice(0, 40), du: v.du, au: dateOk(v.au) && v.au >= v.du ? v.au : v.du }));
  const lieux = (Array.isArray(o.lieux) ? o.lieux : [])
    .map((l) => ({ nom: String((l && l.nom) || "").slice(0, 40), adresse: adresseLue(l && l.adresse) }))
    .filter((l) => l.nom.trim() && cleLieu(l.adresse))
    .slice(0, 60);
  // choix : trajets choisis par Rebecca a partir des fiches enfants (liste brute, nettoyee par pricing/familles.js)
  return { trajets: lireTrajets(o.trajets), forfaits, vacances, lieux, devis: lireDevis(o.devis), transferts: lireTransferts(o.transferts), choix: Array.isArray(o.choix) ? o.choix : [], domicile: adresseLue(o.domicile), existe: Array.isArray(o.trajets) };
}

// Le trajet compte-t-il ce jour de semaine, sur la periode [du ; au] regardee ? (dates vides = toujours)
export function trajetActif(r, w, du = "", au = "") {
  if (!r.jours[w] || !r.jours[w].actif) return false;
  if (r.au && du && r.au < du) return false;
  if (r.du && au && r.du > au) return false;
  return true;
}

/* ---------- Devis -> trajets (un par enfant et par sens) ---------- */

export function periodeDuPlan(plan) {
  if (!DATE_OK.test(plan.date || "")) return { du: "", au: "" };
  if (plan.periode === "jour") return { du: plan.date, au: plan.date };
  return { du: plan.date, au: plan.periode === "mois" ? finDuMois(plan.date) : ajouterJours(plan.date, 6) };
}

export function trajetsDuDevis(plan) {
  const { du, au } = periodeDuPlan(plan);
  const jourUnique = plan.periode === "jour" && du ? jourSemaine(du) : null;
  const liste = [];
  plan.enfants.forEach((e, i) => {
    const ecole = ecoleDe(plan, i);
    const jours = JOURS.map((_, w) => ({ actif: jourUnique === null ? !!e.jours[w].actif : w === jourUnique, heure: "" }));
    const nom = nomEnfant(e, i);
    if (e.sens !== "sortie") {
      liste.push(trajetVide({ id: `devis-m${i}`, nom: `${nom} (matin)`, type: "matin", de: plan.domicile, a: ecole, heure: "", heurePrise: e.heureMatin || "", jours, du, au, client: true }));
    }
    if (e.sens !== "matin") {
      liste.push(trajetVide({ id: `devis-s${i}`, nom: `${nom} (sortie)`, type: "sortie", de: ecole, a: plan.domicile, heure: e.heureSortie || "", jours: jours.map((j, w) => ({ ...j, heure: j.actif ? heureDuJour(e, w) : "" })), du, au, client: true }));
    }
  });
  return liste;
}

/* ---------- Les lieux et les temps de route ---------- */

// Lieux differents de tous les trajets complets (pour demander les temps de route en une seule fois)
export function lieuxDesTrajets(trajets, domicile = null) {
  const vus = new Map();
  if (cleLieu(domicile)) vus.set(cleLieu(domicile), domicile);
  for (const r of trajets) {
    if (manqueTrajet(r)) continue;
    for (const a of [r.de, r.a]) if (!vus.has(cleLieu(a))) vus.set(cleLieu(a), a);
  }
  return [...vus.values()];
}

// Table des durees { "cleA>cleB": minutes } a partir de la matrice renvoyee par le calcul d'itineraire
export function tableDurees(lieux, matrice) {
  const table = {};
  lieux.forEach((a, i) => lieux.forEach((b, j) => {
    if (i !== j && matrice && matrice[i] && typeof matrice[i][j] === "number") table[`${cleLieu(a)}>${cleLieu(b)}`] = matrice[i][j];
  }));
  return table;
}

/* ---------- Le calcul d'une journee ---------- */

// Arrets d'un trajet pour un jour de semaine : la prise puis la depose
function arretsDuTrajet(r, w) {
  const h = heureTrajet(r, w);
  if (r.type === "matin") {
    const limite = HEURE_OK.test(h) ? enMin(h) : null;
    const reelle = HEURE_OK.test(r.heurePrise || "");
    const tot = reelle ? enMin(r.heurePrise) : limite - FENETRE_MATIN;
    return [
      { trajet: r, sorte: "prise", lieu: r.de, tot, souple: !reelle, retardMax: Infinity, limite: null },
      { trajet: r, sorte: "depose", lieu: r.a, tot: null, retardMax: Infinity, limite },
    ];
  }
  return [
    { trajet: r, sorte: "prise", lieu: r.de, tot: enMin(h), souple: false, sortie: true, retardMax: r.peutAttendre ? Infinity : null, limite: null },
    { trajet: r, sorte: "depose", lieu: r.a, tot: null, retardMax: Infinity, limite: null },
  ];
}

// Deroule un ordre d'arrets et renvoie les heures, les retards et ce qui coince
function derouler(ordre, duree, regles, tots = null, maison = "") {
  let t = 0;
  let violation = 0;
  let retard = 0;
  let conduite = 0;
  const lignes = [];
  let avant = null;
  let avantLieu = null;
  let surPlace = 0; // heure d'arrivee a l'endroit ou je suis (plusieurs enfants au meme endroit = un seul arret)
  for (let k = 0; k < ordre.length; k++) {
    const s = ordre[k];
    const cle = cleLieu(s.lieu);
    const memeLieu = k > 0 && proche(avantLieu, s.lieu);
    const route = k === 0 || memeLieu ? 0 : duree(avant, cle, t);
    if (route == null) return null;
    conduite += route;
    const arrivee = k === 0 ? (tots && tots.has(s) ? tots.get(s) : s.tot != null ? s.tot : 0) : memeLieu ? surPlace : t + route + regles.margeRouteMinutes;
    if (!memeLieu) surPlace = arrivee;
    const tot = tots && tots.has(s) ? tots.get(s) : s.tot;
    const debut = s.sorte === "prise" && tot != null ? Math.max(arrivee, tot) : arrivee;
    const ligne = { ...s, arrivee, debut, route, retard: 0, depassement: 0 };
    if (s.sorte === "prise" && s.sortie) {
      ligne.retard = Math.max(0, debut - s.tot);
      const max = s.retardMax === null ? regles.retardMaxMinutes : s.retardMax;
      ligne.depassement = Math.max(0, ligne.retard - max);
      if (max !== Infinity) retard += ligne.retard;
    }
    if (s.sorte === "depose" && s.limite != null) ligne.depassement = Math.max(0, arrivee - s.limite);
    violation += ligne.depassement;
    t = memeLieu ? Math.max(t, debut + regles.arretMinutes) : debut + regles.arretMinutes;
    ligne.depart = t;
    lignes.push(ligne);
    if (!memeLieu) {
      avant = cle;
      avantLieu = s.lieu;
    }
  }
  if (!maison || lignes.length === 0) return { lignes, violation, retard, conduite, fin: t };
  // Depart de la maison et retour a la maison : comptes dans la route (pas d'aller-retour pour rien)
  const aller = cleLieu(ordre[0].lieu) === maison ? 0 : duree(maison, cleLieu(ordre[0].lieu), lignes[0].arrivee);
  const retour = avant === maison ? 0 : duree(avant, maison, t);
  if (aller == null || retour == null) return null;
  const departMaison = lignes[0].arrivee - (aller ? aller + regles.margeRouteMinutes : 0);
  const retourMaison = t + (retour ? retour + regles.margeRouteMinutes : 0);
  return { lignes, violation, retard, conduite: conduite + aller + retour, fin: retourMaison, departMaison, retourMaison };
}

// Le meilleur ordre : d'abord rien qui coince, puis le moins de retard, puis le moins de route, puis fini le plus tot
const note = (r) => [r.violation, r.retard, r.conduite, r.fin];
const meilleur = (a, b) => {
  if (!b) return true;
  const [x, y] = [note(a), note(b)];
  for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k];
  return false;
};

// Meilleur ordre des arrets d'un groupe de trajets (tous les ordres possibles, la prise toujours avant la depose,
// jamais plus d'enfants que de places)
function meilleurOrdre(trajets, w, duree, regles, maison = "") {
  const paires = trajets.map((r) => arretsDuTrajet(r, w));
  // Point de depart : les trajets l'un apres l'autre, dans l'ordre des heures (toujours faisable pour les places)
  const simple = [...paires].sort((a, b) => (a[0].tot ?? 0) - (b[0].tot ?? 0)).flat();
  const depart = derouler(simple, duree, regles, null, maison);
  if (!depart) return null;
  let best = { ...depart, ordre: simple };
  let essais = 0;
  const ordre = [];
  const etat = paires.map(() => 0); // 0 = pas pris, 1 = dans la voiture, 2 = depose
  const explorer = (charge) => {
    if (essais++ > MAX_ESSAIS) return;
    if (ordre.length === paires.length * 2) {
      const r = derouler(ordre, duree, regles, null, maison);
      if (r && meilleur(r, best)) best = { ...r, ordre: [...ordre] };
      return;
    }
    if (ordre.length > 1) {
      const partiel = derouler(ordre, duree, regles);
      if (!partiel) return;
      if (partiel.violation > best.violation || (partiel.violation === best.violation && partiel.retard > best.retard)) return;
      if (partiel.violation === best.violation && partiel.retard === best.retard && partiel.conduite > best.conduite) return;
    }
    for (let i = 0; i < paires.length; i++) {
      if (etat[i] === 2) continue;
      const s = paires[i][etat[i]];
      const places = paires[i][0].trajet.places;
      if (etat[i] === 0 && charge + places > regles.places) continue;
      ordre.push(s);
      etat[i]++;
      explorer(etat[i] === 1 ? charge + places : charge - places);
      etat[i]--;
      ordre.pop();
    }
  };
  explorer(0);
  // Depart « au plus tard » pour les prises du matin sans heure : inutile de partir 45 minutes avant
  const tots = new Map();
  for (const s of [...best.ordre].reverse()) {
    if (s.sorte !== "prise" || !s.souple) continue;
    let bon = s.tot;
    for (let essai = s.tot + 1; essai <= s.tot + FENETRE_MATIN; essai++) {
      tots.set(s, essai);
      const r = derouler(best.ordre, duree, regles, tots, maison);
      if (!r || r.violation > best.violation || r.retard > best.retard) break;
      bon = essai;
    }
    tots.set(s, bon);
  }
  const fin = derouler(best.ordre, duree, regles, tots, maison);
  return fin ? { ...fin, complet: essais <= MAX_ESSAIS } : best;
}

// TEMPS LIBRE PENDANT UNE ACTIVITE (12 nov. 2026, 16h07, Rebecca) : « quand je vais au basket, ca dure une heure,
// je peux peut-etre prendre une petite course aux alentours ». Dans un meme moment, si j'attends au moins
// libreMinutes (20 min) avant un arret, ce temps n'est plus bloque : une pause « Libre » est inseree, et l'arret
// indique l'heure ou il faut repartir (heure de l'arret - route - marge).
function avecTempsLibre(lignes, regles) {
  const seuil = regles.libreMinutes ?? 20;
  const sortie = [];
  lignes.forEach((x, k) => {
    const attente = x.debut - x.arrivee;
    const p = k > 0 ? lignes[k - 1] : null;
    if (p && p.trajet && p.trajet.reste && proche(p.lieu, x.lieu) && x.debut - p.depart >= 1) {
      sortie.push({ pause: true, bloque: true, texte: "Je reste sur place", minutes: Math.round(x.debut - p.depart), du: p.depart, au: x.debut });
      sortie.push(x);
      return;
    }
    if (k > 0 && x.sorte === "prise" && attente >= seuil) {
      const partir = x.debut - x.route - regles.margeRouteMinutes;
      const du = lignes[k - 1].depart;
      if (partir - du >= seuil) {
        sortie.push({ pause: true, libre: true, texte: "Libre, petite course possible aux alentours", minutes: Math.round(partir - du), du, au: partir });
        sortie.push({ ...x, arrivee: x.debut, partir });
        return;
      }
    }
    sortie.push(x);
  });
  return sortie;
}

// OU EST L'ENFANT ? (15 nov. 2026, Rebecca) : « j'ai pose Shyrel chez Alexia pour l'anniversaire, je ne dois pas
// repartir de la maison avec Shyrel pour l'amener au basket, elle est deja chez Alexia ». Pour chaque enfant, ses
// trajets du jour dans l'ordre des heures :
// - un trajet qui part de la MAISON alors que l'enfant a ete depose ailleurs (et pas ramene) part de cet endroit ;
// - « je le recupere a X pour le ramener a la maison » suivi de peu (moins de 30 min) par « je pars de la maison avec
//   lui » : je l'emmene directement de X, sans passer par la maison ;
// - un trajet dont l'enfant est deja a destination disparait.
const cleEnfant = (r) => (String(r.nom || "").includes(" + ") || r.places > 1 ? "" : prenom(r.nom).toLowerCase());
const heureRef = (r, w) => {
  const h = heureTrajet(r, w);
  return HEURE_OK.test(h) ? enMin(h) : HEURE_OK.test(r.heurePrise || "") ? enMin(r.heurePrise) : null;
};
export function suivreEnfants(trajets, w, domicile, seuil = 30) {
  if (!adresseOk(domicile)) return trajets;
  const aLaMaison = (a) => proche(a, domicile);
  const parEnfant = new Map();
  for (const r of trajets) {
    const k = cleEnfant(r);
    if (!k || manqueTrajet(r) || heureRef(r, w) == null) continue;
    if (!parEnfant.has(k)) parEnfant.set(k, []);
    parEnfant.get(k).push(r);
  }
  const remplaces = new Map();
  const retires = new Set();
  for (const liste of parEnfant.values()) {
    if (liste.length < 2) continue;
    // meme heure : « je le recupere a » passe avant « je l'emmene » (on sait alors d'ou il part)
    liste.sort((a, b) => heureRef(a, w) - heureRef(b, w) || (a.type === b.type ? 0 : a.type === "sortie" ? -1 : 1));
    let ou = null;
    let precedent = null;
    for (const r0 of liste) {
      let r = r0;
      if (aLaMaison(r.de)) {
        const direct = precedent && aLaMaison(precedent.a) && !aLaMaison(precedent.de) && heureRef(r, w) - heureRef(precedent, w) < seuil;
        if (direct) {
          retires.add(precedent.id);
          remplaces.delete(precedent.id);
          r = { ...r, de: precedent.de };
        } else if (ou && !aLaMaison(ou)) r = { ...r, de: ou };
      }
      // deja sur place, ou le meme trajet deux fois (ex. « retour de l'anniversaire vers l'ecole » + « aller au basket »)
      const double = precedent && proche(precedent.de, r.de) && proche(precedent.a, r.a) && Math.abs(heureRef(r, w) - heureRef(precedent, w)) <= ECART_GROUPE;
      if (proche(r.de, r.a) || double) {
        retires.add(r0.id);
        continue;
      }
      if (r !== r0) remplaces.set(r0.id, r);
      ou = r.a;
      precedent = r;
    }
  }
  if (!retires.size && !remplaces.size) return trajets;
  return trajets.filter((r) => !retires.has(r.id)).map((r) => remplaces.get(r.id) || r);
}

// Une journee : trajets actifs ce jour de semaine, regroupes par moment (matin, midi, sortie...), ordre calcule.
// duree(cleA, cleB) = minutes de route, ou null si inconnue. Renvoie :
// { statut: "vide" | "possible" | "serre" | "impossible" | "inconnu", arrets: [...], probleme, retard, incomplets }
export function evaluerJour(trajets, w, dureeNormale, t = TARIFS, periode = {}) {
  const regles = t.tournee;
  // 17 nov. 2026 (Rebecca) : trajet exact d'une adresse a l'autre selon l'heure (heures de pointe des reglages
  // « Circulation »), puis le temps d'arret. La marge de route fixe passe a 0 par defaut.
  const duree = routeSelonHeure(dureeNormale, w, t);
  const actifs = suivreEnfants(trajets.filter((r) => trajetActif(r, w, periode.du, periode.au)), w, periode.domicile, regles.retourMaisonMinutes ?? 30);
  const incomplets = actifs.filter((r) => manqueTrajet(r));
  // Enfants pris au meme endroit, a la meme heure, pour le meme endroit (freres et soeurs) = un seul trajet
  const fusion = new Map();
  for (const r of actifs.filter((x) => !manqueTrajet(x))) {
    const cle = [r.type, cleLieu(r.de), cleLieu(r.a), heureTrajet(r, w), r.heurePrise, r.peutAttendre].join("#");
    const deja = fusion.get(cle);
    fusion.set(cle, deja ? { ...deja, places: deja.places + r.places, nom: `${deja.nom} + ${r.nom}`, ids: [...deja.ids, r.id] } : { ...r, ids: [r.id] });
  }
  const bons = [...fusion.values()];
  if (bons.length === 0) return { statut: "vide", arrets: [], probleme: "", retard: 0, incomplets };
  const trop = bons.find((r) => r.places > regles.places);
  if (trop) return { statut: "impossible", arrets: [], probleme: `${trop.nom || "Un trajet"} : ${trop.places} enfants pour ${regles.places} places dans la voiture.`, retard: 0, incomplets };

  // Groupes : trajets proches dans le temps (heure de reference = prise, ou arrivee pour le matin)
  const ref = (r) => {
    const [prise, depose] = arretsDuTrajet(r, w);
    return depose.limite != null ? depose.limite : prise.tot;
  };
  const tries = [...bons].sort((a, b) => ref(a) - ref(b));
  const groupes = [];
  for (const r of tries) {
    const dernier = groupes[groupes.length - 1];
    if (dernier && ref(r) - ref(dernier[dernier.length - 1]) <= ECART_GROUPE) dernier.push(r);
    else groupes.push([r]);
  }

  const maison = cleLieu(periode.domicile);
  const arrets = [];
  let violation = 0;
  let retard = 0;
  let avant = null; // moment precedent de la journee
  for (const g of groupes) {
    const r = meilleurOrdre(g, w, duree, regles, maison);
    if (!r) return { statut: "inconnu", arrets: [], probleme: "Temps de route pas encore calculés.", retard: 0, incomplets };
    violation += r.violation;
    retard += r.retard;
    r.lignes = avecTempsLibre(r.lignes, regles);
    const libre = avant && maison ? r.departMaison - avant.retourMaison : null;
    // 15 nov. 2026 : « je reste sur place » (anniversaire, rendez-vous...) : pas de retour a la maison, creneau bloque
    const finAvant = avant && avant.lignes[avant.lignes.length - 1];
    const resteLa = !!(finAvant && finAvant.trajet && finAvant.trajet.reste && finAvant.sorte === "depose" && proche(finAvant.lieu, r.lignes[0].lieu));
    // 15 nov. 2026 : si le moment d'avant finit A la maison (ou si le suivant commence a la maison), je suis a la
    // maison entre les deux, meme pour moins de 30 min : pas de « petite course » ni de « Partir pour Maison »
    const dejaMaison = !!(finAvant && maison && (proche(finAvant.lieu, periode.domicile) || proche(r.lignes[0].lieu, periode.domicile)));
    const passeMaison = !avant || (!resteLa && maison && (dejaMaison || libre >= regles.retourMaisonMinutes));
    if (avant && resteLa) {
      arrets.push({ pause: true, bloque: true, texte: "Je reste sur place", minutes: Math.max(0, Math.round(r.lignes[0].debut - finAvant.depart)), du: finAvant.depart, au: r.lignes[0].debut });
    } else if (avant && !passeMaison) {
      // J'enchaine sans rentrer : ai-je le temps d'aller de la fin du premier moment au debut du second ?
      const a = avant.lignes[avant.lignes.length - 1];
      const b = r.lignes[0];
      const route = proche(a.lieu, b.lieu) ? 0 : duree(cleLieu(a.lieu), cleLieu(b.lieu), a.depart);
      const arrivee = route == null ? null : a.depart + (route ? route + regles.margeRouteMinutes : 0);
      if (route != null && arrivee <= b.debut && b.debut - arrivee >= (regles.libreMinutes ?? 20)) b.partir = b.debut - (route ? route + regles.margeRouteMinutes : regles.margeRouteMinutes);
      if (arrivee != null && arrivee > b.debut) {
        const manque = Math.round(arrivee - b.debut);
        b.depassement = Math.max(b.depassement, manque);
        violation += manque;
      }
      const libreLa = arrivee == null ? null : Math.max(0, Math.round(b.debut - arrivee));
      arrets.push({ pause: true, texte: libreLa != null && libreLa >= (regles.libreMinutes ?? 20) ? "Libre, petite course possible aux alentours" : maison ? "J'enchaîne sans rentrer à la maison" : "Libre", minutes: libreLa, du: a.depart, au: b.partir != null ? b.partir : null });
    }
    if (avant && passeMaison && maison) {
      arrets.push({ maison: "retour", heure: avant.retourMaison });
      arrets.push({ pause: true, texte: "Libre à la maison", minutes: Math.round(libre), du: avant.retourMaison, au: r.departMaison });
    }
    if (passeMaison && maison) arrets.push({ maison: "depart", heure: r.departMaison });
    arrets.push(...r.lignes);
    avant = r;
  }
  if (avant && maison) arrets.push({ maison: "retour", heure: avant.retourMaison });
  const vrais = arrets.filter((x) => x.trajet);

  const pire = vrais.filter((x) => x.depassement > 0).sort((a, b) => b.depassement - a.depassement)[0];
  let probleme = "";
  if (pire) {
    const nom = pire.trajet.nom || "un trajet";
    probleme = pire.sorte === "depose"
      ? `${nom} : arrivée à ${enHeure(pire.arrivee)} à ${lieuCourt(pire.lieu)}, au lieu de ${enHeure(pire.limite)} au plus tard.`
      : pire.sortie && pire.retard > 0
        ? `${nom} : j'arrive à ${enHeure(pire.debut)} à ${lieuCourt(pire.lieu)}, ${Math.round(pire.retard)} min après la sortie (${regles.retardMaxMinutes} min au maximum).`
        : `${nom} : il manque ${Math.round(pire.depassement)} min pour arriver à ${lieuCourt(pire.lieu)} à ${enHeure(pire.debut)}.`;
  }
  return { statut: violation > 0 ? "impossible" : retard > 0 ? "serre" : "possible", arrets, probleme, retard: Math.round(retard), incomplets };
}

// Texte d'un arret pour l'affichage : « 14h00  Récupérer Noa (sortie) — Gan »
export function texteArret(x, nomLieu = null) {
  const nom = x.trajet.nom || "trajet";
  // Un enfant qui m'attend sans limite (chez une amie...) : pas de « retard » affiche
  const retard = x.sorte === "prise" && x.sortie && x.retard > 0 && x.retardMax !== Infinity ? ` (${Math.round(x.retard)} min après la sortie)` : "";
  // Marge : minutes d'avance sur l'heure prevue (sortie d'ecole, heure de prise, heure limite d'arrivee)
  let avance = null;
  if (x.sorte === "prise" && !x.souple && x.tot != null && x.debut >= x.arrivee && !x.retard) avance = x.debut - x.arrivee;
  if (x.sorte === "depose" && x.limite != null && x.arrivee <= x.limite) avance = x.limite - x.arrivee;
  const marge = avance == null ? "" : avance < 1 ? "juste à l'heure" : `${Math.round(avance)} min d'avance`;
  // 22 nov. 2026 : le nom donne a l'activite (Basket) passe avant le nom trouve par l'adresse (Ecole de Shyrel)
  const nomPropre = x.sorte === "prise" ? x.trajet.nomDe : x.trajet.nomA;
  return { heure: enHeure(x.sorte === "prise" ? x.debut : x.arrivee), texte: `${x.sorte === "prise" ? "Prendre" : "Déposer"} ${nom}`, lieu: nomPropre || (nomLieu && nomLieu(x.lieu)) || lieuCourt(x.lieu), retard, marge };
}

// Reponse pour un devis : chaque jour de semaine concerne, tournee fixe + trajets de la cliente
export function evaluerDevis(tournee, plan, duree, t = TARIFS, domicile = null) {
  const periode = { ...periodeDuPlan(plan), domicile };
  const nouveaux = trajetsDuDevis(plan);
  const jours = [];
  const dejaCalcule = new Map(); // deux jours avec exactement les memes trajets et les memes heures = meme reponse
  const tous = [...tournee, ...nouveaux];
  for (let w = 0; w < JOURS.length; w++) {
    if (!nouveaux.some((r) => r.jours[w].actif)) continue;
    const cle = tous.map((r) => (trajetActif(r, w, periode.du, periode.au) ? `${r.id}@${heureTrajet(r, w)}` : "")).join("|");
    if (!dejaCalcule.has(cle)) dejaCalcule.set(cle, evaluerJour(tous, w, duree, t, periode));
    jours.push({ w, jour: JOURS[w], ...dejaCalcule.get(cle) });
  }
  const ordre = ["impossible", "inconnu", "serre", "possible", "vide"];
  const statut = jours.length ? ordre.find((s) => jours.some((j) => j.statut === s)) : "vide";
  return { statut, jours, nouveaux };
}

// La cliente accepte : ses trajets s'ajoutent a la tournee (avec leurs dates), sans doublon si on clique deux fois.
// Forfait au mois : il est aussi garde (devis + distances) pour comparer chaque mois le prix reel au prix complet.
export function ajouterALaTournee(doc, plan, routes, nomCliente, aujourdhui = "", { sansTrajets = false } = {}) {
  const nom = String(nomCliente || "").trim().slice(0, 60);
  // sansTrajets : les trajets viennent de la fiche de la famille (Repertoire) ; on ne garde ici que le forfait au mois
  if (sansTrajets) return plan.periode === "mois" ? { ...doc, forfaits: [...doc.forfaits, { id: nouvelId(), nom: nom || "Cliente", plan, routes, creeLe: aujourdhui }] } : doc;
  const nouveaux = trajetsDuDevis(plan).map((r) => ({ ...r, id: nouvelId(), nom: nom ? `${r.nom} - ${nom}` : r.nom }));
  const signature = (r) => [r.nom, r.type, cleLieu(r.de), cleLieu(r.a), r.du, r.au, r.jours.map((j, w) => (j.actif ? heureTrajet(r, w) || r.heurePrise : "-")).join("|")].join("#");
  const deja = new Set(doc.trajets.map(signature));
  const ajoutes = nouveaux.filter((r) => !deja.has(signature(r)));
  const forfaits = [...doc.forfaits];
  if (plan.periode === "mois" && ajoutes.length) forfaits.push({ id: nouvelId(), nom: nom || "Cliente", plan, routes, creeLe: aujourdhui });
  return { ...doc, trajets: [...doc.trajets, ...ajoutes], forfaits };
}

/* ---------- Ma tournee dans mon calendrier (12 nov. 2026, 15h23) ----------
   Chaque moment de la journee (du depart de la maison au retour) devient un creneau fixe bloque, chaque semaine :
   les clientes ne peuvent plus reserver pendant ces trajets. Meme format que les « creneaux fixes » du Calendrier
   ({ jours, debut, fin, actif }), sans aucun nom ni adresse (ce document est public). Les jours identiques sont
   regroupes ; Chabbat, fetes et vacances scolaires levent ces creneaux comme avant. */
const auCinq = (min, haut) => (haut ? Math.ceil(min / 5) * 5 : Math.floor(min / 5) * 5);
const hhmm = (min) => {
  const m = Math.max(0, Math.min(1439, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// Moments d'une journee calculee : [{ debut, fin }] en minutes
export function momentsDuJour(jour) {
  const moments = [];
  let courant = null;
  const fermer = () => {
    if (courant && courant.fin > courant.debut) moments.push(courant);
    courant = null;
  };
  for (const x of jour.arrets || []) {
    if (x.pause) {
      if (x.bloque) continue; // je reste sur place : le moment continue, le creneau reste bloque
      fermer();
      continue;
    }
    if (x.maison === "depart") {
      fermer();
      courant = { debut: x.heure, fin: x.heure };
      continue;
    }
    if (x.maison === "retour") {
      if (courant) courant.fin = Math.max(courant.fin, x.heure);
      fermer();
      continue;
    }
    if (!x.trajet) continue;
    const debut = x.partir != null ? x.partir : Math.min(x.arrivee, x.debut);
    const fin = Math.max(x.depart != null ? x.depart : x.debut, x.debut);
    if (!courant) courant = { debut, fin };
    else courant.fin = Math.max(courant.fin, fin);
  }
  fermer();
  return moments;
}

// Creneaux fixes a partir de ma tournee. Renvoie null si un temps de route manque (on n'invente rien).
export function creneauxDeLaTournee(trajets, duree, domicile = null, t = TARIFS, du = "") {
  const parHoraire = new Map();
  for (let w = 0; w < JOURS.length; w++) {
    const j = evaluerJour(trajets, w, duree, t, { du, au: "", domicile });
    if (j.statut === "inconnu") return null;
    for (const m of momentsDuJour(j)) {
      const debut = hhmm(auCinq(m.debut, false));
      const fin = hhmm(auCinq(m.fin, true));
      if (fin <= debut) continue;
      const cle = `${debut}-${fin}`;
      if (!parHoraire.has(cle)) parHoraire.set(cle, { jours: [], debut, fin, actif: true });
      parHoraire.get(cle).jours.push(w);
    }
  }
  return [...parHoraire.values()].sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : a.jours[0] - b.jours[0])).slice(0, 20);
}

// Liste a enregistrer (une liste vide ferait revenir les anciens creneaux du programme : on met un creneau inactif)
export const creneauxAEnregistrer = (liste) => (liste && liste.length ? liste : [{ jours: [0], debut: "00:00", fin: "00:05", actif: false }]);
export const memesCreneaux = (a, b) => JSON.stringify(creneauxAEnregistrer(a)) === JSON.stringify(creneauxAEnregistrer(b));

/* ---------- Confier des trajets a Jeremy pour UNE date (12 nov. 2026, 15h32) ----------
   transfert = { id, date, trajets: [identifiants des trajets confies], membre (uid), nomMembre }
   - ce jour-la, ces trajets sortent de MA journee : mon calendrier ne bloque plus que le reste (creneaux par date) ;
   - ils deviennent une mission dans le planning du coequipier (heures et etapes calculees) et bloquent ses horaires. */
export function lireTransferts(liste) {
  if (!Array.isArray(liste)) return [];
  return liste
    .filter((x) => x && typeof x === "object" && DATE_OK.test(x.date || "") && Array.isArray(x.trajets) && x.trajets.length && x.membre)
    .slice(0, 200)
    .map((x) => ({ id: String(x.id || nouvelId()).slice(0, 40), date: x.date, trajets: x.trajets.map((t) => String(t).slice(0, 80)).slice(0, 20), membre: String(x.membre).slice(0, 128), nomMembre: String(x.nomMembre || "").slice(0, 60), debut: HEURE_OK.test(x.debut || "") ? x.debut : "", fin: HEURE_OK.test(x.fin || "") ? x.fin : "", noms: Array.isArray(x.noms) ? x.noms.map((n) => String(n).slice(0, 80)).slice(0, 20) : [] }));
}

const jourDe = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const trajetsDuJourDate = (trajets, date) => trajets.filter((r) => !manqueTrajet(r) && trajetActif(r, jourDe(date), date, date));
export const idsConfies = (transferts, date) => new Set(transferts.filter((x) => x.date === date).flatMap((x) => x.trajets));

// Mes creneaux bloques pour UNE date ou des trajets ont ete confies. null si un temps de route manque.
export function creneauxDeLaDate(trajets, date, transferts, duree, domicile = null, t = TARIFS, jours = {}) {
  const confies = idsConfies(transferts, date);
  // Vacances scolaires ce jour-la : pas de tournee, seules mes taches du jour bloquent
  const restants = vacancesDuJour(date, t) ? [] : appliquerJour(trajetsDuJourDate(trajets, date), date, jours).filter((r) => !confies.has(r.id));
  const j = evaluerJour(restants, jourDe(date), duree, t, { du: date, au: date, domicile });
  if (j.statut === "inconnu") return null;
  return [
    ...momentsDuJour(j).map((m) => ({ debut: hhmm(auCinq(m.debut, false)), fin: hhmm(auCinq(m.fin, true)) })),
    // 26 nov. 2026 : une tache avec une adresse dans une ville au nord / au sud de Netanya publie son sens
    // (seulement « nord » ou « sud », jamais l'adresse) : le site accepte alors un transport dans le meme sens
    ...tachesDuJour(jours, date).map((x) => {
      const z = x.lieu && x.lieu.label ? detecterZone(x.lieu.label, t) : null;
      const s0 = z && t.zones[z] && t.zones[z].axe ? t.zones[z].axe.sens : null;
      const sens = s0 === "nord" || s0 === "sud" ? s0 : null;
      return { debut: x.debut, fin: x.fin, ...(sens ? { sens } : {}) };
    }),
  ]
    .filter((c) => c.fin > c.debut)
    .sort((a, b) => (a.debut < b.debut ? -1 : 1));
}

// Toutes les dates a venir avec des trajets confies -> { date: [{ debut, fin }] } (liste vide = rien a bloquer ce jour-la)
export function creneauxParDate(trajets, transferts, duree, domicile = null, t = TARIFS, depuis = "", jours = {}) {
  const sortie = {};
  for (const date of [...new Set([...transferts.map((x) => x.date), ...Object.keys(jours || {})])].sort()) {
    if (depuis && date < depuis) continue;
    const c = creneauxDeLaDate(trajets, date, transferts, duree, domicile, t, jours);
    if (c === null) return null;
    sortie[date] = c;
  }
  return sortie;
}

// La mission du coequipier : les trajets confies seuls, dans le meilleur ordre, avec les heures
export function missionDuTransfert(trajets, ids, date, duree, t = TARIFS, nomLieu = null, jours = {}) {
  // 25 nov. 2026 : avec les changements du jour (heure changee, trajet ajoute ce jour seulement)
  const choisis = appliquerJour(trajetsDuJourDate(trajets, date), date, jours).filter((r) => ids.includes(r.id));
  const j = evaluerJour(choisis, jourDe(date), duree, t, { du: date, au: date });
  if (j.statut === "inconnu" || !choisis.length) return null;
  const arrets = j.arrets.filter((x) => x.trajet);
  const etapes = arrets.map((x) => {
    const a = texteArret(x, nomLieu);
    // 25 nov. 2026 : « Déposer Shyrel » et pas « Déposer Shyrel · École » (le nom du trajet garde l'école) ;
    // le lieu (chez Deborah, son adresse) suit l'arret
    const qui = nomsCourts(x.trajet.nom) || "l'enfant";
    return { heure: a.heure, texte: `${x.sorte === "prise" ? "Prendre" : "Déposer"} ${qui}`, lieu: a.lieu, adresse: x.lieu.label };
  });
  const moments = momentsDuJour(j);
  const debut = hhmm(auCinq(Math.min(...moments.map((m) => m.debut)) - 15, false)); // 15 min pour arriver au 1er arret
  const fin = hhmm(auCinq(Math.max(...moments.map((m) => m.fin)), true));
  return { date, debut, fin, etapes, statut: j.statut, probleme: j.probleme };
}

export function messageMission(m, nomMembre = "") {
  const [a, mo, jj] = m.date.split("-").map(Number);
  const jour = new Date(Date.UTC(a, mo - 1, jj, 12)).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const ecole = (m.etapes || []).length > 0 && m.etapes.every((e) => /^(Prendre|Déposer) /.test(e.texte || ""));
  return [`Bonjour${nomMembre ? " " + nomMembre : ""} 😊 Peux-tu faire ${ecole ? "ces trajets d'école" : "ceci"} ${jour} ?`, "", ...m.etapes.map((e) => `${e.heure} : ${e.texte}${e.lieu ? ` · ${e.lieu}` : ""}${e.adresse ? ` (${e.adresse})` : ""}`), "", "Merci ! Rebecca"].join("\n");
}

/* ---------- Ma journee dans mon Calendrier (12 nov. 2026, 16h07) ----------
   Rebecca : « c'est mon agenda, je ne dois pas avoir "creneau deja reserve", je dois voir ce que j'ai a faire ».
   Le deroule d'une journee de tournee devient une liste d'etapes datees (minutes) a meler aux courses du jour :
   { min, genre: "maison" | "partir" | "arret" | "libre" | "pause", heure, texte, lieu, marge, adresse, jusqua, minutes } */
// Prendre ou deposer un enfant A LA MAISON n'est pas une etape a part : « Partir de la maison avec Shyrel ».
// « Joy · École (aller) + Liel · École (aller) » -> « Joy et Liel » (le lieu est deja ecrit a cote)
const prenom = (n) => String(n || "").replace(/\s*\([^)]*\)\s*$/, "").split(" · ")[0].split(" - enfant")[0].trim();
const nomsCourts = (nom) => [...new Set(String(nom || "").split(" + ").map(prenom).filter(Boolean))].join(" et ");
const nomCourt = (x) => nomsCourts(x.trajet.nom);
export function filTournee(jour, nomLieu = null, domicile = null) {
  const sortie = [];
  let dernier = 0;
  const maison = cleLieu(domicile);
  const avec = []; // enfants deposes a la maison, annonces au retour
  for (const x of (jour && jour.arrets) || []) {
    if (x.maison) {
      dernier = x.heure;
      if (x.maison === "retour") {
        const noms = [...new Set(avec.splice(0).filter(Boolean))];
        sortie.push({ min: x.heure, genre: "maison", heure: enHeure(x.heure), texte: `De retour à la maison${noms.length ? " avec " + noms.join(" et ") : ""}` });
      } else sortie.push({ min: x.heure, genre: "maison", heure: enHeure(x.heure), texte: "Partir de la maison" });
      continue;
    }
    if (x.trajet && maison && proche(x.lieu, domicile)) {
      const precedent = sortie[sortie.length - 1];
      if (x.sorte === "prise" && precedent && precedent.genre === "maison" && precedent.texte.startsWith("Partir")) {
        precedent.texte += (precedent.texte.includes(" avec ") ? " et " : " avec ") + (nomCourt(x) || "l'enfant");
        dernier = x.depart != null ? x.depart : dernier;
        continue;
      }
      if (x.sorte === "depose") {
        avec.push(nomCourt(x));
        dernier = x.depart != null ? x.depart : x.arrivee;
        continue;
      }
    }
    if (x.pause) {
      const libre = x.libre || /^Libre/.test(x.texte || "");
      sortie.push({ min: (x.du != null ? x.du : dernier) + 0.1, genre: libre ? "libre" : "pause", heure: x.du != null ? enHeure(x.du) : "", jusqua: x.au != null ? enHeure(x.au) : "", texte: x.texte || "Libre", minutes: x.minutes });
      continue;
    }
    if (!x.trajet) continue;
    const a = texteArret(x, nomLieu);
    const min = x.sorte === "prise" ? x.debut : x.arrivee;
    // 22 nov. 2026 : « Partir pour … » a la meme heure que l'arret (deja sur place, temps libre aux alentours) : inutile
    if (x.partir != null && x.partir < min - 1) sortie.push({ min: x.partir, genre: "partir", heure: enHeure(x.partir), texte: `Partir pour ${a.lieu}` });
    const qui = nomsCourts(x.trajet.nom) || x.trajet.nom || "trajet";
    sortie.push({ min, genre: "arret", heure: a.heure, texte: `${x.sorte === "prise" ? "Prendre" : "Déposer"} ${qui}${a.retard}`, lieu: a.lieu, marge: a.marge, adresse: x.lieu, coince: x.depassement > 0, ids: x.trajet.ids || [x.trajet.id], type: x.trajet.type, sorte: x.sorte });
    dernier = x.depart != null ? x.depart : min;
  }
  return sortie;
}

// Ma journee pour UNE date : trajets du jour, sans ceux confies a un coequipier. null = rien a calculer ce jour-la.
export function journeeDeLaDate(trajets, date, transferts, duree, domicile = null, t = TARIFS, jours = {}) {
  const confies = idsConfies(transferts || [], date);
  const restants = appliquerJour(trajetsDuJourDate(trajets, date), date, jours).filter((r) => !confies.has(r.id));
  if (!restants.length) return null;
  return evaluerJour(restants, jourDe(date), duree, t, { du: date, au: date, domicile });
}

/* ---------- Modifier UNE journee sans toucher a ma tournee (12 nov. 2026, 16h29) ----------
   Rebecca : « dans ma journee de mon calendrier, un bouton modifier ou supprimer : ca supprime de la journee mais ca
   touche pas a ma tournee programmee pour toutes les semaines ». Document prive admin/tourneeJours :
   { "AAAA-MM-JJ": { retires: [identifiants de trajets], heures: { identifiant: "HH:MM" } } }
   - retire : ce trajet n'a pas lieu ce jour-la (pas d'ecole, pas d'activite, enfant malade...) ;
   - heure : ce jour-la seulement, nouvelle heure (matin : arriver au plus tard ; retour : heure de sortie).
   Le Calendrier public est recalcule pour cette date seulement (creneaux par date). */
export function lireJours(json) {
  let o;
  try {
    o = typeof json === "string" ? JSON.parse(json || "{}") : json;
  } catch {
    o = {};
  }
  const sortie = {};
  if (!o || typeof o !== "object" || Array.isArray(o)) return sortie;
  for (const [date, v] of Object.entries(o).slice(0, 400)) {
    if (!DATE_OK.test(date) || !v || typeof v !== "object") continue;
    const retires = (Array.isArray(v.retires) ? v.retires : []).map((x) => String(x).slice(0, 80)).slice(0, 40);
    const heures = {};
    for (const [id, h] of Object.entries(v.heures && typeof v.heures === "object" ? v.heures : {}).slice(0, 40)) if (HEURE_OK.test(h)) heures[String(id).slice(0, 80)] = h;
    const taches = (Array.isArray(v.taches) ? v.taches : [])
      .filter((x) => x && HEURE_OK.test(x.debut) && HEURE_OK.test(x.fin) && x.fin > x.debut)
      .slice(0, 30)
      .map((x) => ({ id: String(x.id || nouvelId()).slice(0, 40), titre: String(x.titre || "").slice(0, 80) || "Tâche", debut: x.debut, fin: x.fin, lieu: adresseLue(x.lieu), ...detailsTache(x) }));
    const faits = {};
    for (const [cle, h] of Object.entries(v.faits && typeof v.faits === "object" ? v.faits : {}).slice(0, 60)) if (HEURE_OK.test(h)) faits[String(cle).slice(0, 200)] = h;
    const ajouts = lireAjouts(v.ajouts);
    const avec = {};
    for (const [cle, l] of Object.entries(v.avec && typeof v.avec === "object" ? v.avec : {}).slice(0, 60)) {
      const noms = (Array.isArray(l) ? l : []).map((x) => String(x || "").trim().slice(0, 30)).filter(Boolean).slice(0, 6);
      if (noms.length) avec[String(cle).slice(0, 200)] = noms;
    }
    // 25 nov. 2026 : taches confiees a un coequipier ce jour-la { idTache: { mission, membre, nom } }
    const confiees = {};
    for (const [id, c] of Object.entries(v.confiees && typeof v.confiees === "object" ? v.confiees : {}).slice(0, 30)) {
      if (c && typeof c === "object" && c.mission && c.membre) confiees[String(id).slice(0, 40)] = { mission: String(c.mission).slice(0, 40), membre: String(c.membre).slice(0, 128), nom: String(c.nom || "").slice(0, 60) };
    }
    if (retires.length || Object.keys(heures).length || taches.length || Object.keys(faits).length || ajouts.length || Object.keys(avec).length || Object.keys(confiees).length) sortie[date] = { retires, heures, taches, faits, ajouts, ...(Object.keys(avec).length ? { avec } : {}), ...(Object.keys(confiees).length ? { confiees } : {}) };
  }
  return sortie;
}

const jourVide = () => ({ retires: [], heures: {}, taches: [], faits: {}, ajouts: [], avec: {}, confiees: {} });
const propre = (jours, date, j) => {
  const suite = { ...jours };
  j = { ...jourVide(), ...j };
  if (j.retires.length || Object.keys(j.heures).length || j.taches.length || Object.keys(j.faits).length || j.ajouts.length || Object.keys(j.avec || {}).length || Object.keys(j.confiees || {}).length) suite[date] = j;
  else delete suite[date];
  return suite;
};

// Les trajets du jour, une fois mes changements de ce jour-la appliques
export function appliquerJour(trajets, date, jours = {}) {
  const j = (jours || {})[date];
  if (!j) return trajets;
  const w = jourDe(date);
  return [...trajets, ...(j.ajouts || []).filter((r) => !manqueTrajet(r))]
    .filter((r) => !j.retires.includes(r.id))
    .map((r) => {
      const h = j.heures[r.id];
      if (!h) return r;
      return { ...r, heurePrise: r.type === "matin" ? "" : r.heurePrise, jours: r.jours.map((x, i) => (i === w ? { ...x, heure: h } : x)) };
    });
}

export function retirerCeJour(jours, date, ids) {
  const j = { ...jourVide(), ...(jours[date] || {}) };
  return propre(jours, date, { ...j, retires: [...new Set([...j.retires, ...ids])] });
}
export function remettreCeJour(jours, date, ids) {
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const heures = { ...j.heures };
  for (const id of ids) delete heures[id];
  return propre(jours, date, { ...j, retires: j.retires.filter((x) => !ids.includes(x)), heures });
}
export function changerHeureCeJour(jours, date, ids, heure) {
  if (!HEURE_OK.test(heure || "")) return jours;
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const heures = { ...j.heures };
  for (const id of ids) heures[id] = heure;
  return propre(jours, date, { ...j, heures });
}
// « Remettre la journee normale » : les trajets reviennent comme chaque semaine ; mes taches du jour restent
export const journeeNormale = (jours, date) => {
  const j = (jours || {})[date] || {};
  return propre(jours, date, { ...jourVide(), taches: j.taches || [], faits: j.faits || {}, ajouts: j.ajouts || [], avec: j.avec || {}, confiees: j.confiees || {} });
};

/* ---------- Ramassage ponctuel (13 nov. 2026, 08h30) ----------
   Rebecca : « un ramassage scolaire, c'est pas un creneau, c'est une heure a laquelle je dois recuperer. Si l'enfant
   est dans mon repertoire, ses adresses et son heure se mettent toutes seules ; sinon je marque ou je le prends et
   ou je le depose. Et ca se met au bon endroit dans ma journee. »
   -> un VRAI trajet de la tournee pour CE jour seulement (jours[date].ajouts) : calcule avec les temps de route,
   place dans le fil, Waze, Modifier, ✓ Fait, creneau bloque sur le site comme les autres trajets.
   sens : "recuperer" (sortie : heure de sortie) ou "deposer" (matin : arriver au plus tard a). */
function lireAjouts(liste) {
  const bruts = (Array.isArray(liste) ? liste : []).filter((r) => r && typeof r === "object").slice(0, 20);
  return lireTrajets(bruts).map((r, i) => ({ ...r, id: /^p/.test(r.id) ? r.id : "p" + r.id, ...(bruts[i].famille ? { famille: String(bruts[i].famille).slice(0, 40) } : {}) }));
}
export function trajetPonctuel({ date, sens, heure, de, a, nom, famille = "", reste = false }) {
  if (!DATE_OK.test(date || "") || !HEURE_OK.test(heure || "") || !adresseOk(de) || !adresseOk(a)) return null;
  const w = jourDe(date);
  const r = trajetVide({
    id: "p" + nouvelId(),
    nom: String(nom || "Enfant").slice(0, 60),
    type: sens === "deposer" ? "matin" : "sortie",
    de,
    a,
    jours: JOURS.map((_, i) => ({ actif: i === w, heure: i === w ? heure : "" })),
    du: date,
    au: date,
    client: true,
    ...(reste && sens === "deposer" ? { reste: true } : {}),
  });
  return famille ? { ...r, famille: String(famille).slice(0, 40) } : r;
}
export const ajoutsDesJours = (jours) => Object.values(jours || {}).flatMap((j) => (j && j.ajouts) || []);
export const estPonctuel = (id) => /^p/.test(String(id || ""));
export function ajouterTrajetCeJour(jours, date, trajet) {
  const liste = (Array.isArray(trajet) ? trajet : [trajet]).filter((r) => r && !manqueTrajet(r));
  if (!liste.length) return jours;
  const j = { ...jourVide(), ...(jours[date] || {}) };
  return propre(jours, date, { ...j, ajouts: [...j.ajouts, ...liste] });
}
export function retirerAjout(jours, date, ids) {
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const heures = { ...j.heures };
  for (const id of ids) delete heures[id];
  return propre(jours, date, { ...j, ajouts: j.ajouts.filter((r) => !ids.includes(r.id)), heures });
}

/* ---------- « ✓ Fait » : valider une etape de ma journee (13 nov. 2026, 08h04) ----------
   Rebecca : « en plus de Waze et Modifier, valider la course que je coche ». Pour CE jour seulement :
   faits = { cle de l'etape: "HH:MM" (heure ou elle a coche) }. Recocher = annuler. */
export function cleEtape(e) {
  if (!e) return "";
  // 25 nov. 2026, 22h30 : une tâche à plusieurs étapes (prendre, arrêts, déposer) -> une clé par étape
  if (e.genre === "tache" && e.tache && e.tache.id) return "t:" + e.tache.id + (typeof e.cle === "string" && /^(partir|prise|depose|retour|arret\d)@/.test(e.cle) ? ":" + e.cle.split("@")[0] : "");
  if (e.genre === "arret" && Array.isArray(e.ids) && e.ids.length) return "a:" + [...e.ids].sort().join("+") + ":" + (e.sorte || "");
  return "";
}
export const etapeValidable = (e) => !!cleEtape(e);
export const faitA = (jours, date, cle) => (((jours || {})[date] || {}).faits || {})[cle] || "";
export function validerEtape(jours, date, cle, heure) {
  if (!DATE_OK.test(date || "") || !cle || !HEURE_OK.test(heure || "")) return jours;
  const j = { ...jourVide(), ...(jours[date] || {}) };
  return propre(jours, date, { ...j, faits: { ...j.faits, [cle]: heure } });
}
export function annulerEtape(jours, date, cle) {
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const faits = { ...j.faits };
  delete faits[cle];
  return propre(jours, date, { ...j, faits });
}

// TACHES DU JOUR (12 nov. 2026, 16h29) : « rajouter une tache si j'ai une course a faire, et bloquer un creneau ».
// tache = { id, titre, debut, fin, lieu } ; elle bloque ce creneau sur le site (sans titre ni lieu : c'est public)
// 12 nov. 2026, 22h52 : on choisit d'abord le TYPE (ramassage scolaire, course ou livraison, rendez-vous beaute,
// autre : docteur...), puis pour qui, et si c'est un adulte (18 ans et plus) ou un enfant (mineur).
// En plus : { type, pour, age ("adulte" | "enfant" | ""), enfant: { famille, enfant } (fiche du Repertoire) | null }
export const TYPES_TACHE = [
  { v: "ramassage", l: "Trajet d'un enfant (école, activité, anniversaire…)", icone: "🎒" },
  { v: "course", l: "Course / Livraison", icone: "📦" },
  { v: "beaute", l: "Rendez-vous beauté", icone: "💅" },
  { v: "autre", l: "Autre (docteur…)", icone: "📌" },
  // 25 nov. 2026, 21h51 (Rebecca : amener sa nièce à l'aéroport dimanche à 5h) : prendre quelqu'un et le déposer
  { v: "transport", l: "Transport / aéroport", icone: "✈️" },
  // 25 nov. 2026, 22h30 (Rebecca : « je récupère ma sœur, elle est avec moi pendant ma cliente, on déjeune à Tel-Aviv,
  // je la laisse à l'hôtel ») : un trajet privé avec un passager et des arrêts ; le pro passe toujours avant
  { v: "perso", l: "Trajet personnel (quelqu'un avec moi)", icone: "🚗" },
];
// Aéroport Ben Gourion (bouton rapide du formulaire ; trajet estimé à vol d'oiseau, comme les autres tâches)
// approx : la position sert à estimer le trajet ; Waze cherche par le nom (il connaît le Terminal 3)
export const AEROPORT_BEN_GOURION = { label: "Ben Gurion Airport Terminal 3", lat: 32.0055, lon: 34.8854, approx: true };
export const iconeTache = (t) => (TYPES_TACHE.find((x) => x.v === (t && t.type)) || TYPES_TACHE.find((x) => x.v === "autre")).icone;
function detailsTache(x) {
  const type = TYPES_TACHE.some((t) => t.v === x.type) ? x.type : "autre";
  const age = x.age === "adulte" || x.age === "enfant" ? x.age : type === "ramassage" ? "enfant" : "";
  const e = x.enfant && typeof x.enfant === "object" && x.enfant.enfant ? { famille: String(x.enfant.famille || "").slice(0, 40), enfant: String(x.enfant.enfant).slice(0, 40) } : null;
  // 13 nov. 2026 : une course pour un « compte entre nous » (gg...) : adresse de livraison en plus, prix note a la fin
  const plus = type === "course" ? { compte: String(x.compte || "").slice(0, 40), livraison: adresseLue(x.livraison) } : {};
  // 25 nov. 2026, 21h55 : l'adresse « d'abord passer prendre » (Autre) et « où je la prends » (Transport) est gardée
  const prise = type === "autre" || type === "transport" || type === "perso" ? { prise: adresseLue(x.prise) } : {};
  const arrets = type === "perso" ? { arrets: lireArretsPerso(x.arrets) } : {};
  // 26 nov. 2026 (18h27) : Transport / aéroport avec un vol (je l'amène ou je la récupère) : la fiche du vol et les heures
  const vol = type === "transport" ? { vol: lireVolTache(x.vol) } : {};
  return { type, pour: String(x.pour || "").trim().slice(0, 60), age, enfant: type === "ramassage" ? e : null, ...plus, ...prise, ...arrets, ...vol };
}
// Fiche du vol d'une tâche « Transport / aéroport » (26 nov. 2026, 18h27, Rebecca : « je mets son numéro de vol et
// l'heure où je la récupère : ça me dit à quelle heure partir, ça bloque l'aller et le retour »).
// sens : "vers" (je la prends chez elle et je l'amène à l'aéroport) ou "depuis" (je la récupère à l'aéroport).
// partir, prise, depose, retour : les heures calculées des 4 étapes (partir de la maison ... de retour à la maison)
export function lireVolTache(v) {
  if (!v || typeof v !== "object" || (v.sens !== "vers" && v.sens !== "depuis")) return null;
  const h = (x) => (HEURE_OK.test(x || "") ? x : "");
  const r = { sens: v.sens, numero: String(v.numero || "").trim().toUpperCase().slice(0, 12), heureVol: h(v.heureVol), terminal: String(v.terminal || "").trim().slice(0, 4), partir: h(v.partir), prise: h(v.prise), depose: h(v.depose), retour: h(v.retour) };
  return r.partir && r.prise && r.depose && r.retour ? r : null;
}
// Les 4 étapes d'un transport aéroport : partir de la maison, prendre, déposer, de retour à la maison
export function etapesVol(x) {
  const v = x && x.type === "transport" ? lireVolTache(x.vol) : null;
  if (!v) return [];
  const qui = x.pour ? ` ${x.pour}` : "";
  const vol = `${v.numero ? "vol " + v.numero : "vol"}${v.heureVol ? (v.sens === "vers" ? " · décolle " : " · atterrit ") + v.heureVol.replace(":", "h") : ""}${v.terminal ? " · T" + v.terminal : ""}`;
  // Terminal 1 (vols low cost, Eilat) n'est pas au même endroit que le Terminal 3 : Waze va au bon terminal.
  // 2 déc. 2026 (Rebecca, 1er déc. 21h43, devant le T1 : « l'adresse n'est pas correcte ») : l'ancien point du T1
  // était en réalité celui du Terminal 3 (gare) ; points corrigés (Wikivoyage) : T1 31.9951/34.8958, T3 32.0009/34.8711
  const aeroport = TERMINAUX[v.terminal === "1" ? "1" : "3"];
  const chezElle = v.sens === "vers" ? x.prise || null : x.lieu || null;
  const etape = (heure, texte, adresse, cle, duree = 5) => ({ min: enMin(heure), heure: hm(enMin(heure)), jusqua: hm(enMin(heure) + duree), texte, adresse, cle: cle + "@" + x.id });
  const sortie = [etape(v.partir, `🚗 Partir de la maison${v.sens === "vers" ? " (prendre" + qui + ")" : " pour l'aéroport"}`, null, "partir")];
  if (v.sens === "vers") {
    sortie.push(etape(v.prise, `Prendre${qui}`, chezElle, "prise"));
    sortie.push(etape(v.depose, `Déposer${qui} à l'aéroport · ${vol}`, aeroport, "depose"));
  } else {
    sortie.push(etape(v.prise, `🛬 Récupérer${qui} à l'aéroport · ${vol}`, aeroport, "prise", 15));
    sortie.push(etape(v.depose, `Déposer${qui}`, chezElle, "depose"));
  }
  sortie.push(etape(v.retour, "🏠 De retour à la maison", null, "retour", 0));
  return sortie;
}
// Trajet personnel : arrêts entre la prise et la dépose (déjeuner, hôtel…), chacun avec ses heures (3 au plus)
export function lireArretsPerso(l) {
  return (Array.isArray(l) ? l : [])
    .map((a) => ({ nom: String((a && a.nom) || "").trim().slice(0, 60), adresse: adresseLue(a && a.adresse), debut: HEURE_OK.test((a && a.debut) || "") ? a.debut : "", fin: HEURE_OK.test((a && a.fin) || "") ? a.fin : "" }))
    .filter((a) => a.debut && (a.nom || a.adresse))
    .map((a) => ({ ...a, fin: a.fin && a.fin > a.debut ? a.fin : a.debut }))
    .sort((a, b) => (a.debut < b.debut ? -1 : 1))
    .slice(0, 3);
}
// Les étapes d'un trajet personnel, dans l'ordre : prendre la personne, les arrêts, la déposer.
// min = minutes depuis minuit ; jusqua = fin de l'étape (« 12h50 ») ; perso = étape privée (jamais facturée)
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}h${String(m % 60).padStart(2, "0")}`;
export function etapesPerso(x) {
  if (!x || x.type !== "perso" || !HEURE_OK.test(x.debut || "") || !HEURE_OK.test(x.fin || "")) return [];
  const qui = x.pour ? ` ${x.pour}` : "";
  const sortie = [{ min: enMin(x.debut), heure: hm(enMin(x.debut)), jusqua: hm(enMin(x.debut) + 5), texte: `Prendre${qui}`, adresse: x.prise || null, cle: "prise@" + x.id, perso: true }];
  (x.arrets || []).forEach((a, i) => sortie.push({ min: enMin(a.debut), heure: hm(enMin(a.debut)), jusqua: hm(Math.max(enMin(a.fin), enMin(a.debut) + 5)), texte: a.nom || "Arrêt", adresse: a.adresse || null, cle: `arret${i}@${x.id}`, perso: true }));
  sortie.push({ min: enMin(x.fin), heure: hm(enMin(x.fin)), jusqua: hm(enMin(x.fin) + 5), texte: `Déposer${qui}${x.titre && !/^(Trajet avec|Tâche$)/.test(x.titre) ? " · " + x.titre : ""}`, adresse: x.lieu || null, cle: "depose@" + x.id, perso: true });
  return sortie.sort((a, b) => a.min - b.min);
}
// Qui est avec moi dans la voiture à cette minute (trajets personnels du jour) : « Debo »
export function avecMoiPerso(taches, minute) {
  return (taches || []).filter((x) => x && x.type === "perso" && HEURE_OK.test(x.debut || "") && HEURE_OK.test(x.fin || "") && minute >= enMin(x.debut) && minute < enMin(x.fin)).map((x) => x.pour || "quelqu'un");
}
export function ajouterTache(jours, date, tache) {
  const { titre, debut, fin, lieu = null } = tache || {};
  if (!DATE_OK.test(date) || !HEURE_OK.test(debut || "") || !HEURE_OK.test(fin || "") || fin <= debut) return jours;
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const t = { id: nouvelId(), titre: String(titre || "").trim().slice(0, 80) || "Tâche", debut, fin, lieu: lieu || null, ...detailsTache(tache) };
  return propre(jours, date, { ...j, taches: [...j.taches, t].sort((a, b) => (a.debut < b.debut ? -1 : 1)) });
}
// Modifier une tache (quoi, heures, adresse) : elle garde sa place, son creneau bloque suit les nouvelles heures
export function modifierTache(jours, date, id, tache) {
  const { titre, debut, fin, lieu = null } = tache || {};
  if (!HEURE_OK.test(debut || "") || !HEURE_OK.test(fin || "") || fin <= debut) return jours;
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const taches = j.taches.map((x) => (x.id === id ? { ...x, titre: String(titre || "").trim().slice(0, 80) || "Tâche", debut, fin, lieu: lieu || null, ...detailsTache(tache) } : x));
  return propre(jours, date, { ...j, taches: taches.sort((a, b) => (a.debut < b.debut ? -1 : 1)) });
}
export function retirerTache(jours, date, id) {
  const j = { ...jourVide(), ...(jours[date] || {}) };
  const confiees = { ...(j.confiees || {}) };
  delete confiees[id];
  return propre(jours, date, { ...j, taches: j.taches.filter((x) => x.id !== id), confiees });
}
// Mes taches du jour, SANS celles confiees a un coequipier (25 nov. 2026)
export const tachesDuJour = (jours, date) => {
  const j = (jours || {})[date] || {};
  const c = j.confiees || {};
  return (j.taches || []).filter((x) => !c[x.id]);
};
/* ---------- Confier une tache a un coequipier (25 nov. 2026) ----------
   Rebecca : « confié à Jérémy, sur toutes mes tâches, peu importe la tâche ; ça apparaît sur son agenda et ça
   s'enlève du mien ; pas besoin qu'il accepte ». La tache reste enregistree chez Rebecca (pour « Je le reprends »)
   mais sort de sa journee ; la mission (missionsEquipe) apparait dans le planning du coequipier. */
export const tachesConfiees = (jours, date) => {
  const j = (jours || {})[date] || {};
  const c = j.confiees || {};
  return (j.taches || []).filter((x) => c[x.id]).map((x) => ({ tache: x, ...c[x.id] }));
};
export function confierTacheCeJour(jours, date, idTache, info) {
  const j = { ...jourVide(), ...((jours || {})[date] || {}) };
  if (!j.taches.some((x) => x.id === idTache) || !info || !info.mission || !info.membre) return jours;
  return propre(jours, date, { ...j, confiees: { ...(j.confiees || {}), [idTache]: { mission: info.mission, membre: info.membre, nom: info.nom || "" } } });
}
export function reprendreTacheCeJour(jours, date, idTache) {
  const j = { ...jourVide(), ...((jours || {})[date] || {}) };
  const confiees = { ...(j.confiees || {}) };
  delete confiees[idTache];
  return propre(jours, date, { ...j, confiees });
}
// Les etapes de la mission d'une tache : « Passer prendre … » si besoin, puis la tache (heure, quoi, ou)
export function missionDeLaTache(x, nomLieu = null) {
  if (!x || !HEURE_OK.test(x.debut || "") || !HEURE_OK.test(x.fin || "")) return null;
  const lieu = (a) => (a && a.label ? (nomLieu && nomLieu(a)) || String(a.label).split(",")[0] : "");
  const etapes = [];
  if (x.prise && x.prise.label) etapes.push({ heure: "avant", texte: `Passer prendre${x.pour ? " " + x.pour : ""}`, lieu: lieu(x.prise), adresse: x.prise.label });
  etapes.push({ heure: x.debut.replace(":", "h"), texte: `${x.titre}${x.pour && !x.prise ? " · " + x.pour : ""} (jusqu'à ${x.fin.replace(":", "h")})`, lieu: lieu(x.lieu), adresse: x.lieu && x.lieu.label ? x.lieu.label : "" });
  if (x.livraison && x.livraison.label) etapes.push({ heure: "ensuite", texte: "Livrer", lieu: lieu(x.livraison), adresse: x.livraison.label });
  return { debut: x.debut, fin: x.fin, etapes };
}
// Garde seulement les dates a partir d'hier (le document ne grossit pas)
/* ---------- Avec ou sans moi dans la voiture (19 nov. 2026, 14h10) ----------
   Rebecca : « avec ou sans Shyrel » sur n'importe quelle course, livraison, tache ou etape de ma journee, pour savoir
   si ma fille est avec moi dans la voiture. Ce jour-la seulement. cle = cleEtape(e) ou "c:" + id de la course. */
export const avecMoiDe = (jours, date, cle) => ((((jours || {})[date] || {}).avec || {})[cle]) || [];
export function changerAvecMoi(jours, date, cle, prenoms) {
  if (!cle) return jours;
  const j = { ...jourVide(), ...((jours || {})[date] || {}) };
  const avec = { ...(j.avec || {}) };
  const liste = [...new Set((prenoms || []).map((p) => String(p || "").trim().slice(0, 30)).filter(Boolean))];
  if (liste.length) avec[cle] = liste;
  else delete avec[cle];
  return propre(jours, date, { ...j, avec });
}
export const texteAvecMoi = (prenoms) => (prenoms && prenoms.length ? "avec " + (prenoms.length > 1 ? prenoms.slice(0, -1).join(", ") + " et " + prenoms[prenoms.length - 1] : prenoms[0]) : "");

export const joursAVenir = (jours, depuis) => Object.fromEntries(Object.entries(jours).filter(([d]) => d >= depuis));

/* ---------- Km de ma journee (13 nov. 2026, 09h36) ----------
   Rebecca : « je ne peux pas calculer les km ; tu sais ou je recupere, ou je depose, et que je pars de la maison :
   ca devrait calculer les km parcourus et les mettre dans les statistiques ». Km = somme des trajets entre les
   arrets de la journee, maison comprise (depart et retour). km(cleA, cleB) = distance routiere, null si inconnue. */
export function kmDuJour(jour, domicile, km) {
  if (!jour || !Array.isArray(jour.arrets)) return 0;
  let prev = null;
  let total = 0;
  for (const x of jour.arrets) {
    const pos = x.maison ? domicile : x.trajet ? x.lieu : null;
    if (!adresseOk(pos)) continue;
    if (prev && cleLieu(prev) !== cleLieu(pos)) total += km(cleLieu(prev), cleLieu(pos)) || 0;
    prev = pos;
  }
  return Math.round(total * 10) / 10;
}
