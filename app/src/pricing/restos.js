import { avancementDe } from "./suiteClient.js";
// ESPACE RESTAURANT + BOUTON « EN LIGNE » (V2, 19 nov. 2026) - regles pures - Rebecca Services
// Decisions de Rebecca (19 nov., 16h25) :
//  - la commande arrive par les DEUX moyens : le lien prive du restaurant (#/resto/CLE) ET WhatsApp (Rebecca la saisit) ;
//  - le restaurant paie la livraison, avec un releve chaque semaine (dimanche -> samedi, paiement le dimanche) ;
//  - refus automatique si personne ne repond en 5 minutes ; personne en ligne = la commande ne part pas ;
//  - « En ligne » : Accepter (la livraison va dans le Calendrier) / Refuser / Passer a Jeremy ou a un coursier.
// Les courses du site restent prioritaires : la carte previent quand une course est deja prevue a cette heure-la.
import { avecCreneaux, contratDe, grilleA, prixPro, semaineDe } from "./commercants.js";
import { prixAvecFidelite } from "./programmesClients.js";
import { creneauDe, dansCreneau } from "./creneauxResto.js";
import { duDe, encaisseDe } from "./finCourse.js";
import { telNormalise } from "./clients.js";

export const DELAI_REPONSE_MS = 5 * 60 * 1000;
const CLE_OK = /^[A-Za-z0-9]{20,40}$/;
const HEURE_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const cents = (x) => Math.round(x * 100) / 100;

/* ---------- Lien prive du restaurant ---------- */
export const cleRestoValide = (cle) => CLE_OK.test(String(cle || ""));
export const lireLienResto = (hash) => {
  const m = /^#\/resto\/([A-Za-z0-9]{20,40})\/?$/.exec(String(hash || ""));
  return m ? m[1] : "";
};
export const lienResto = (cle, origine = "https://rebeccaservices.com") => `${origine}/#/resto/${cle}`;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
// Cle impossible a deviner (24 caracteres) : c'est le « mot de passe » du restaurant
export function nouvelleCleResto(hasard = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))) {
  return Array.from(hasard(24), (o) => ALPHABET[o % ALPHABET.length]).join("");
}

const adresseNette = (a) => {
  if (!a || typeof a !== "object" || !String(a.label || "").trim()) return null;
  const r = { label: String(a.label).trim().slice(0, 300) };
  if (typeof a.lat === "number" && typeof a.lon === "number" && Math.abs(a.lat) <= 90 && Math.abs(a.lon) <= 180) {
    r.lat = a.lat;
    r.lon = a.lon;
  }
  return r;
};

// Ce que le restaurant voit de lui-meme (document restos/CLE) : nom, telephone, adresse de retrait, tarifs du contrat
export function restoDepuisFiche(f) {
  const c = contratDe(f);
  const adresse = adresseNette(f && f.domicile) || adresseNette(f && f.adresses && f.adresses[0] && f.adresses[0].adresse);
  return {
    nom: String((f && f.nom) || "").trim().slice(0, 60) || "Restaurant",
    telephone: String((f && f.telephone) || "").trim().slice(0, 20),
    adresse,
    tarifs: { jusqua3: c.jusqua3, de3a6: c.de3a6, enPlus: c.enPlus, tresLourd: c.tresLourd ?? 5 },
    // 20 nov. 2026 : formule B / A + B -> ses créneaux et sa grille A (prix hors créneaux) ; règles v32
    formule: ["A", "B", "AB"].includes(c.formule) ? c.formule : "A",
    ...(avecCreneaux(c.formule) ? { creneaux: String(c.creneaux || "").slice(0, 200), tarifsA: grilleA(c) } : {}),
    moyen: c.moyen,
    ficheId: String((f && f.id) || "").slice(0, 40),
    actif: true,
    // 6 déc. 2026 : niveau de fidélité validé par Rebecca pour un mois (règles v51)
    ...(c.fidelite && /^\d{4}-\d{2}$/.test(c.fidelite.mois || "") ? { fidelite: { mois: c.fidelite.mois, niveau: String(c.fidelite.niveau || "").slice(0, 20), remise: Math.max(0, Math.min(50, Number(c.fidelite.remise) || 0)), prioritaire: c.fidelite.prioritaire === true } } : {}),
  };
}

/* ---------- En ligne ---------- */
// « En ligne » ne compte que le jour ou Rebecca l'a mis (oublie le soir = hors ligne le lendemain)
export const enLigneActif = (etat, jour) => !!etat && etat.enLigne === true && etat.jour === jour;

// Le restaurant peut-il envoyer une commande maintenant ?
export function peutCommander({ resto, etat, jour, dispo }) {
  if (!resto || resto.actif === false) return { ok: false, raison: "Ce lien n'est plus actif. Contactez Rebecca sur WhatsApp." };
  if (dispo && dispo.ouvert === false) return { ok: false, raison: `${dispo.titre}. ${dispo.detail || ""}`.trim() };
  if (!enLigneActif(etat, jour)) return { ok: false, raison: "Rebecca n'est pas en ligne pour le moment : la commande ne peut pas partir. Réessayez plus tard ou écrivez-lui sur WhatsApp." };
  return { ok: true, raison: "" };
}

// 20 nov. 2026 (Rebecca) : commande PROGRAMMÉE pour un autre jour (ex. envoyée vendredi pour dimanche soir).
// Pas besoin que Rebecca soit « En ligne » ; jamais pendant une fermeture (Chabbat, fêtes) ni pour un jour fermé.
export const JOURS_PROGRAMMATION = 30;
export function peutProgrammer({ resto, aujourdhui, jourChoisi, pretA, dispo, fermeture }) {
  if (!resto || resto.actif === false) return { ok: false, raison: "Ce lien n'est plus actif. Contactez Rebecca sur WhatsApp." };
  // 20 nov. 2026 (Rebecca) : une commande programmée peut partir même pendant Chabbat ; elle attend dans « À valider »
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jourChoisi || "")) return { ok: false, raison: "Choisissez le jour de la livraison." };
  if (aujourdhui && jourChoisi <= aujourdhui) return { ok: false, raison: "Pour aujourd'hui, choisissez « Aujourd'hui »." };
  if (aujourdhui && jourChoisi > ajouterJoursR(aujourdhui, JOURS_PROGRAMMATION)) return { ok: false, raison: `Au plus ${JOURS_PROGRAMMATION} jours à l'avance.` };
  if (fermeture) return { ok: false, raison: `Rebecca ne travaille pas à ce moment-là (${fermeture}). Choisissez un autre jour ou une autre heure.` };
  if (pretA && !HEURE_OK.test(pretA)) return { ok: false, raison: "Indiquez l'heure à laquelle la commande est prête." };
  return { ok: true, raison: "" };
}
const ajouterJoursR = (d, n) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/* ---------- Commande ---------- */
// f : { client, telClient, adresse {label, lat?, lon?}, pretA "HH:MM", note }
export function validerCommande(f) {
  if (!String((f && f.client) || "").trim()) return "Indiquez le prénom du client.";
  if (!telNormalise(f.telClient)) return "Indiquez le téléphone du client.";
  if (!adresseNette(f.adresse)) return "Indiquez l'adresse de livraison.";
  if (!HEURE_OK.test(f.pretA || "")) return "Indiquez l'heure à laquelle la commande est prête.";
  if (String(f.note || "").length > 300) return "La note est trop longue (300 caractères au plus).";
  if (!(lourdsDe(f) >= 0 && lourdsDe(f) <= 30)) return "Articles très lourds : entre 0 et 30.";
  if (String(f.numero || "").trim().length > 20) return "Le numéro de commande est trop long (20 caractères au plus).";
  return "";
}

// 22 nov. 2026 (Rebecca) : un numéro par commande, pour savoir laquelle récupérer au restaurant.
// Le restaurant peut écrire SON numéro (ticket de caisse) ; sinon un code automatique, jamais le même (tiré de
// l'identifiant de la commande). Prioritaire = à livrer en premier.
export const codeCommande = (id) => String(id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 5).toUpperCase();
export const numeroCommande = (c) => (c && String(c.numero || "").trim() ? `n° ${String(c.numero).trim()}` : `#${codeCommande(c && c.id)}`);
// 20 nov. 2026 : articles très lourds (pack d'eau, carton lourd) = supplément par article ; sacs ordinaires gratuits
export const lourdsDe = (f) => {
  const n = Math.round(Number((f && f.tresLourds) || 0));
  return Number.isFinite(n) ? n : -1;
};
// Document a ecrire (creeLe ajoute au moment de l'ecriture). source : "lien" (le restaurant) ou "whatsapp" (Rebecca)
export function commandePropre(f, jour, source = "lien", programmee = false) {
  const lourds = Math.max(0, Math.min(30, lourdsDe(f)));
  return {
    ...(lourds > 0 ? { tresLourds: lourds } : {}),
    ...(programmee && source !== "whatsapp" ? { programmee: true } : {}),
    ...(String(f.numero || "").trim() ? { numero: String(f.numero).trim().slice(0, 20) } : {}),
    ...(f.prioritaire === true ? { prioritaire: true } : {}),
    client: String(f.client).trim().slice(0, 60),
    telClient: String(f.telClient).trim().slice(0, 20),
    adresse: adresseNette(f.adresse),
    pretA: f.pretA,
    note: String(f.note || "").trim().slice(0, 300),
    jour,
    statut: source === "whatsapp" ? "acceptee" : "nouvelle",
    source: source === "whatsapp" ? "whatsapp" : "lien",
  };
}

const enMs = (t) => {
  if (!t) return null;
  if (typeof t === "number") return t;
  if (typeof t.toMillis === "function") return t.toMillis();
  if (typeof t.seconds === "number") return t.seconds * 1000;
  const d = Date.parse(t);
  return Number.isFinite(d) ? d : null;
};
export const creeMs = (c) => enMs(c && c.creeLe);

// Statut affiche : une commande « nouvelle » sans reponse depuis 5 minutes est refusee automatiquement
export function etatCommande(c, maintenantMs) {
  if (!c) return "";
  if (c.statut !== "nouvelle") return c.statut || "";
  if (c.programmee) return "nouvelle"; // programmée : pas de refus automatique, Rebecca répond quand elle peut
  const t = creeMs(c);
  return t != null && maintenantMs - t >= DELAI_REPONSE_MS ? "expiree" : "nouvelle";
}
export function secondesRestantes(c, maintenantMs) {
  const t = creeMs(c);
  if (t == null) return Math.round(DELAI_REPONSE_MS / 1000);
  return Math.max(0, Math.ceil((t + DELAI_REPONSE_MS - maintenantMs) / 1000));
}
export const compteARebours = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const LIBELLES = {
  nouvelle: "⏳ En attente de réponse",
  acceptee: "✓ Acceptée",
  refusee: "✗ Refusée",
  expiree: "✗ Sans réponse en 5 minutes (refusée automatiquement)",
  annulee: "Annulée",
  livree: "✓ Livrée",
};

// Heure « prete a » proposee : maintenant + n minutes, arrondie aux 5 minutes
export function heurePlus(heureActuelle, n) {
  const m = /^(\d{2}):(\d{2})$/.exec(heureActuelle || "");
  if (!m) return "";
  const total = Math.min(23 * 60 + 55, Math.ceil((Number(m[1]) * 60 + Number(m[2]) + n) / 5) * 5);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/* ---------- Prix et livraison ---------- */
// 20 nov. 2026 (Rebecca) : la grille qui s'applique à une commande prête ce jour-là à cette heure-là.
// Formule B ou A + B : dans un créneau réservé -> prix B ; en dehors -> prix A. Formule A : prix A.
export function tarifsResto(resto, jour, heure) {
  const r = resto || {};
  const t = r.tarifs || {};
  if (!avecCreneaux(r.formule)) return t;
  if (dansCreneau(r.creneaux, jour, heure)) return t;
  return r.tarifsA && typeof r.tarifsA === "object" ? r.tarifsA : grilleA({ formule: r.formule });
}
export const dansSonCreneau = (resto, jour, heure) => !!resto && avecCreneaux(resto.formule) && dansCreneau(resto.creneaux, jour, heure);

// Prix du contrat selon les km (null = au-dela de 12 km ou km inconnus : Rebecca tape le prix)
export function prixCommande(tarifs, km, tresLourds = 0) {
  const c = contratDe({ contratPro: tarifs || {} });
  const p = prixPro(c, km);
  const n = Math.max(0, Math.round(Number(tresLourds) || 0));
  return p == null ? null : cents(p + n * (Number(c.tresLourd) || 0));
}

// PALIER VOLUME (validé par Rebecca le 25 nov. 2026) : formule B / A + B, dans un même créneau réservé le même jour,
// à partir de la 10e livraison, chaque livraison passe à 20 ₪ (≤ 3 km) ou 30 ₪ (3 à 6 km). Au-delà de 6 km : prix normal.
// Jamais plus cher que le prix normal. Seules comptent les commandes acceptées ou livrées.
export const PALIER_VOLUME = { aPartirDe: 10, jusqua3: 20, de3a6: 30 };
export function rangDansCreneau(resto, commandes = [], jour, heure, sauf = null) {
  const cr = resto && avecCreneaux(resto.formule) ? creneauDe(resto.creneaux, jour, heure) : null;
  if (!cr) return 0;
  const deja = (commandes || []).filter((c) => c && c.id !== sauf && (!resto.cle || !c.cle || c.cle === resto.cle) && c.jour === jour && ["acceptee", "livree"].includes(c.statut) && HEURE_OK.test(c.pretA || "") && c.pretA >= cr.debut && c.pretA < cr.fin).length;
  return deja + 1;
}
export function prixCommandeResto(resto, jour, heure, km, tresLourds = 0, commandes = [], sauf = null) {
  const base = prixCommande(tarifsResto(resto, jour, heure), km, tresLourds);
  // 6 déc. 2026 : fidélité du mois (Silver / Gold / VIP) ; non cumulable avec le palier volume -> le plus favorable
  if (base == null || !(Number(km) <= 6) || rangDansCreneau(resto, commandes, jour, heure, sauf) < PALIER_VOLUME.aPartirDe) return prixAvecFidelite(base, base, resto, jour);
  const tl = Math.max(0, Math.round(Number(tresLourds) || 0)) * (Number((resto.tarifs || {}).tresLourd) || 0);
  return prixAvecFidelite(cents(Math.min(base, (Number(km) <= 3 ? PALIER_VOLUME.jusqua3 : PALIER_VOLUME.de3a6) + tl)), base, resto, jour);
}

// La livraison qui entre dans le Calendrier (meme forme qu'une course ajoutee a la main, source « manuel »).
// Le telephone est celui du RESTAURANT : elle compte dans son releve de la semaine (Repertoire -> fiche -> Finances).
export function demandeDepuisCommande(resto, c, { cle, id, prix, km = null, minutes = null }) {
  const details = {
    recuperation: adresseNette(resto.adresse) || { label: resto.nom },
    livraison: adresseNette(c.adresse),
    destinataire: c.client,
    telDestinataire: c.telClient,
    commandeResto: { cle, id },
  };
  if (c.note) details.instructions = c.note;
  if (c.numero) details.numeroResto = String(c.numero).slice(0, 20);
  if (c.prioritaire === true) details.prioritaire = true;
  const lignes = [
    `Commande ${numeroCommande(c)} du restaurant ${resto.nom} (${c.source === "whatsapp" ? "WhatsApp" : "lien privé"})${c.prioritaire === true ? " · ⚡ PRIORITAIRE" : ""}.`,
    `Prête à ${String(c.pretA).replace(":", "h")}.`,
    `Récupération : ${details.recuperation.label}`,
    `Livraison : ${details.livraison ? details.livraison.label : ""}`,
    `Client : ${c.client} · ${c.telClient}`,
  ];
  if (c.tresLourds > 0) lignes.push(`Articles très lourds : ${c.tresLourds}`);
  if (c.note) lignes.push("", c.note);
  return {
    service: "livraison",
    serviceTitre: "Livraison",
    date: c.jour,
    heure: c.pretA,
    nom: resto.nom.slice(0, 100),
    telephone: resto.telephone || "000",
    moyenPaiement: ["Bit", "Revolut", "Espèces", "Virement"].includes(resto.moyen) ? resto.moyen : "Bit",
    prixEstime: null,
    prixFinal: cents(Number(prix)),
    surDevis: false,
    kmEstime: typeof km === "number" ? km : null,
    minutesEstimees: typeof minutes === "number" ? minutes : null,
    details,
    message: lignes.join("\n").slice(0, 5000),
    statut: "acceptee",
    source: "manuel",
  };
}

// Priorite aux courses du site : courses deja acceptees ce jour-la a moins d'une heure de l'heure « prete »
export function coursesProches(demandes = [], jour, heure, fenetreMin = 60) {
  const m = /^(\d{2}):(\d{2})$/.exec(heure || "");
  if (!m) return [];
  const t = Number(m[1]) * 60 + Number(m[2]);
  return demandes
    .filter((d) => d && d.date === jour && d.statut === "acceptee" && HEURE_OK.test(d.heure || "") && !(d.details && d.details.commandeResto))
    .filter((d) => Math.abs(Number(d.heure.slice(0, 2)) * 60 + Number(d.heure.slice(3)) - t) <= fenetreMin)
    .sort((a, b) => a.heure.localeCompare(b.heure));
}

/* ---------- Suivi et releve ---------- */
// Ce qu'il faut mettre a jour dans la commande quand la livraison avance (ou null)
export function majSuivi(c, demande, mouvements = []) {
  if (!c || !demande) return null;
  const maj = {};
  if (demande.statut === "terminee") {
    const du = duDe(demande);
    if (c.statut !== "livree") maj.statut = "livree";
    if (c.prix !== du) maj.prix = du;
    const paye = du > 0 && encaisseDe(mouvements, demande.id) >= du;
    if (!!c.payee !== paye) maj.payee = paye;
  } else if (demande.statut === "annulee" && c.statut === "acceptee") maj.statut = "annulee";
  else if (demande.statut === "acceptee" && typeof demande.prixFinal === "number" && c.prix !== demande.prixFinal) maj.prix = demande.prixFinal;
  // 20 nov. 2026 : où en est la livraison (en route, arrivée au restaurant, récupérée, livrée), vu par le restaurant
  const etape = String(avancementDe(demande) || "").slice(0, 120);
  if (etape && c.statut !== "annulee" && (c.etape || "") !== etape) maj.etape = etape;
  return Object.keys(maj).length ? maj : null;
}

// Releve de la semaine, cote restaurant : ses livraisons faites (commandes « livree »)
export function releveResto(commandes = [], semaine) {
  if (!semaine) return null;
  const lignes = commandes
    .filter((c) => c && c.statut === "livree" && DATE_OK.test(c.jour || "") && c.jour >= semaine.debut && c.jour <= semaine.fin)
    .sort((a, b) => (a.jour + a.pretA).localeCompare(b.jour + b.pretA))
    .map((c) => ({ c, du: cents(Number(c.prix) || 0), paye: c.payee === true }));
  const du = cents(lignes.reduce((s, l) => s + l.du, 0));
  const paye = cents(lignes.filter((l) => l.paye).reduce((s, l) => s + l.du, 0));
  return { ...semaine, lignes, nb: lignes.length, du, paye, reste: cents(du - paye) };
}
export const semaineResto = (jour) => semaineDe(jour);

/* ---------- Messages ---------- */
const h = (x) => String(x || "").replace(":", "h");
// Notification sur le telephone de Rebecca
export function messageNotifResto(resto, c) {
  return {
    titre: `🍕 Commande ${String((resto && resto.nom) || "restaurant").slice(0, 40)}`,
    corps: [numeroCommande(c) + (c.prioritaire === true ? " ⚡ prioritaire" : ""), c.programmee ? `📅 Programmée le ${String(c.jour || "").split("-").reverse().join("/")} à ${h(c.pretA)}` : `Prête à ${h(c.pretA)}`, c.adresse && c.adresse.label, c.programmee ? "" : "Réponds en 5 min"].filter(Boolean).join(" · ").slice(0, 180),
    tag: `resto-${c.id || ""}`,
    lien: "/admin#/admin?onglet=commandes-resto", // 19 nov. 2026 : ouvre l'onglet « Commandes restaurants »
  };
}
// Message WhatsApp que le restaurant peut envoyer (et que Rebecca saisit ensuite)
// 20 nov. 2026 : + le jour (commande programmée) et le prix affiché au restaurant (extra = { jour, prix, km, formule })
export function messageWhatsAppResto(nomResto, f, extra = {}) {
  const jourFr = extra.jour ? String(extra.jour).split("-").reverse().join("/") : "";
  return [
    `Bonjour Rebecca, c'est ${nomResto} 🍕`,
    extra.jour ? `Une livraison programmée pour le ${jourFr} :` : "Une livraison :",
    String(f.numero || "").trim() ? `Commande n° ${String(f.numero).trim()}` : "",
    f.prioritaire === true ? "⚡ Prioritaire (à livrer en premier)" : "",
    String(f.client || "").trim() ? `Client : ${String(f.client).trim()}${f.telClient ? " · " + String(f.telClient).trim() : ""}` : "",
    f.adresse && f.adresse.label ? `Adresse : ${f.adresse.label}` : "",
    f.pretA ? `Prête à ${h(f.pretA)}` : "",
    lourdsDe(f) > 0 ? `Articles très lourds : ${lourdsDe(f)}` : "",
    String(f.note || "").trim() ? `Note : ${String(f.note).trim()}` : "",
    typeof extra.prix === "number" ? `Prix de la livraison : ${extra.prix} ₪${typeof extra.km === "number" ? ` (${extra.km} km${extra.formule ? `, prix ${extra.formule}` : ""})` : ""}` : "",
  ].filter(Boolean).join("\n");
}
// Message du lien, envoye au restaurant par WhatsApp
export const messageLienResto = (nom, lien) =>
  [
    `Bonjour ${nom},`,
    "Voici votre espace livraison Rebecca Services (gardez ce lien pour vous, c'est votre accès) :",
    lien,
    "Vous y envoyez vos commandes et suivez la réponse en direct (sans réponse en 5 minutes, la commande est refusée automatiquement : vous pouvez alors la confier à quelqu'un d'autre).",
    "Vous y voyez aussi le relevé de chaque semaine : livraisons, montant dû et payé.",
    "Astuce : sur iPhone, touchez Partager puis « Sur l'écran d'accueil » pour l'avoir comme une appli.",
    "Merci, Rebecca",
  ].join("\n");

// 19 nov. 2026 (Rebecca) : une livraison d'un restaurant partenaire n'est pas une course d'une cliente :
// pas d'acompte, pas de fidélité, pas de merci / avis / relance, pas de reçu (payée avec le relevé du dimanche).
export const estLivraisonResto = (d) => !!(d && d.details && d.details.commandeResto);
// « Je suis en route » : au CLIENT du restaurant (pas au restaurant)
export function messageEnRouteResto(d, lienSuivi = "") {
  const v = (d && d.details) || {};
  return [`Bonjour${v.destinataire ? " " + String(v.destinataire).split(" ")[0] : ""}, c'est Rebecca Services 🛵`, `Je vous apporte votre commande de ${d.nom}, j'arrive dans quelques minutes.`, lienSuivi ? `Suivez ma voiture en direct : ${lienSuivi}` : "", "Merci !"].filter(Boolean).join("\n");
}
// Merci et avis : au RESTAURANT (jamais à son client : article 6 du contrat)
export function messageMerciResto(d, heure = "") {
  const v = (d && d.details) || {};
  return [`Bonjour ${d.nom}, c'est Rebecca Services 🛵`, `La commande ${v.numeroResto ? "n° " + v.numeroResto : "#" + codeCommande(v.commandeResto && v.commandeResto.id)}${v.destinataire ? " de " + v.destinataire : ""} est bien livrée ✓${heure ? " à " + heure.replace(":", "h") : ""}.`, "Elle est ajoutée à votre relevé de la semaine. Merci pour votre confiance !", "Rebecca"].join("\n");
}
export function messageAvisResto(d) {
  return [`Bonjour ${d.nom}, c'est Rebecca 🙏`, "Merci de me confier vos livraisons ! Un petit retour sur la façon dont ça se passe (délais, soin, échanges) m'aiderait beaucoup : répondez simplement à ce message.", "Rebecca Services · rebeccaservices.com"].join("\n");
}

/* ---------- Commandes restaurants : corriger, annuler, demander une info (22 nov. 2026, Rebecca) ----------
   « Pareil, les boutons pour modifier, supprimer, demander plus d'informations si on a besoin sur la cliente
   pour pouvoir livrer, quelle assistance. » */
// Correction d'une commande par Rebecca : { erreur } ou { commande, demande } (champs a ecrire de chaque cote)
export function champsCorrectionCommande(c, f, prix) {
  const pret = { ...f, pretA: f.pretA || c.pretA };
  const err = validerCommande(pret);
  if (err) return { erreur: err };
  if (!DATE_OK.test(f.jour || c.jour || "")) return { erreur: "Indiquez le jour de la livraison." };
  const p = prix == null || prix === "" ? null : Number(String(prix).replace(",", "."));
  if (p != null && !(p > 0 && p <= 2000)) return { erreur: "Prix invalide (entre 1 et 2000 ₪)." };
  const propre = commandePropre(pret, f.jour || c.jour, c.source === "whatsapp" ? "whatsapp" : "lien");
  const lourds = propre.tresLourds || 0;
  const commande = { client: propre.client, telClient: propre.telClient, adresse: propre.adresse, pretA: propre.pretA, note: propre.note, jour: propre.jour, tresLourds: lourds, numero: propre.numero || "", prioritaire: propre.prioritaire === true };
  if (p != null) commande.prix = cents(p);
  if (c.statut === "acceptee") commande.arriveeVers = propre.pretA;
  const demande = {
    date: propre.jour,
    heure: propre.pretA,
    "details.livraison": propre.adresse,
    "details.destinataire": propre.client,
    "details.telDestinataire": propre.telClient,
    "details.instructions": propre.note,
    "details.numeroResto": propre.numero || "",
    "details.prioritaire": propre.prioritaire === true,
  };
  if (p != null) demande.prixFinal = cents(p);
  return { commande, demande };
}

const prenomDe = (n) => String(n || "").trim().split(" ")[0];
// Messages au restaurant (ou au client) pour livrer sans souci
export const SUJETS_AIDE_RESTO = [
  { id: "info", libelle: "❓ Demander une info au restaurant", vers: "resto" },
  { id: "injoignable", libelle: "📵 Client injoignable", vers: "resto" },
  { id: "adresse", libelle: "📍 Adresse introuvable / incomplète", vers: "resto" },
  { id: "attente", libelle: "⏳ Commande pas prête", vers: "resto" },
  { id: "client", libelle: "💬 Écrire au client", vers: "client" },
];
export function messageAideResto(sujet, nomResto, c) {
  const qui = `${c && (c.numero || c.id) ? " " + numeroCommande(c) : ""}${c && c.client ? ` de ${prenomDe(c.client)}` : ""}`;
  const heure = c && c.pretA ? ` (prête à ${h(c.pretA)})` : "";
  const adresse = c && c.adresse && c.adresse.label ? c.adresse.label : "";
  const debut = `Bonjour ${nomResto || ""}, c'est Rebecca Services 🛵`.replace("  ", " ");
  if (sujet === "injoignable") return [debut, `Pour la commande${qui}${heure} : je suis devant l'adresse et le client ne répond pas (${c.telClient || "téléphone"}).`, "Avez-vous un autre numéro ou une consigne (laisser à la porte, au gardien) ?", "Merci, Rebecca"].join("\n");
  if (sujet === "adresse") return [debut, `Pour la commande${qui}${heure} : je ne trouve pas l'adresse${adresse ? ` « ${adresse} »` : ""}.`, "Pouvez-vous me préciser (bâtiment, étage, code, repère) ?", "Merci, Rebecca"].join("\n");
  if (sujet === "attente") return [debut, `Je suis au restaurant pour la commande${qui}${heure}.`, "Elle sera prête dans combien de minutes ?", "Merci, Rebecca"].join("\n");
  if (sujet === "client") return [`Bonjour ${prenomDe(c && c.client)}, c'est Rebecca Services 🛵, je vous livre la commande de ${nomResto || "votre restaurant"}.`, "Pouvez-vous me confirmer l'adresse exacte (bâtiment, étage, code) ?", "Merci !"].join("\n");
  return [debut, `Pour la commande${qui}${heure} :`, "pouvez-vous me donner une précision pour la livrer (adresse exacte, étage, code, téléphone) ?", "Merci, Rebecca"].join("\n");
}

// Numéro d'une livraison du Calendrier (demande créée depuis une commande de restaurant)
export const numeroLivraison = (d) => {
  const v = (d && d.details) || {};
  return v.numeroResto ? `n° ${v.numeroResto}` : `#${codeCommande(v.commandeResto && v.commandeResto.id)}`;
};

// 22 nov. 2026 (Rebecca) : relevé du dimanche, envoyé au restaurant (WhatsApp et e-mail), avec chaque numéro
const frD = (j) => (DATE_OK.test(j || "") ? j.split("-").reverse().join("/") : "");
export function messageReleveResto(nom, r, moyen = "") {
  if (!r) return "";
  const lignes = r.lignes.map((l) => `• ${frD(l.c.jour)} ${h(l.c.pretA)} · ${numeroCommande(l.c)} · ${l.c.client || ""} · ${l.du} ₪${l.paye ? " (payé)" : ""}`);
  return [
    `Bonjour ${nom},`,
    `Voici le relevé de vos livraisons Rebecca Services du ${frD(r.debut)} au ${frD(r.fin)} :`,
    ...(lignes.length ? lignes : ["Aucune livraison cette semaine."]),
    `Total : ${r.nb} livraison${r.nb > 1 ? "s" : ""}, ${r.du} ₪.`,
    r.paye > 0 ? `Déjà payé : ${r.paye} ₪.` : "",
    r.reste > 0 ? `Reste à payer : ${r.reste} ₪, le ${frD(r.paiementLe)}${moyen ? ` par ${moyen}` : ""}.` : r.nb ? "Tout est réglé, merci !" : "",
    "Merci pour votre confiance, Rebecca · rebeccaservices.com",
  ].filter(Boolean).join("\n");
}
// Semaine qui vient de finir (le dimanche : la semaine d'avant)
export const semaineFinie = (jour) => semaineDe(new Date(Date.parse(jour + "T12:00:00Z") - 7 * 864e5).toISOString().slice(0, 10));

// 22 nov. 2026 (Rebecca) : temps d'attente au restaurant (arrivée -> récupérée), par restaurant
const minDe = (x) => (/^\d{2}:\d{2}$/.test(x || "") ? Number(x.slice(0, 2)) * 60 + Number(x.slice(3)) : null);
export function attenteRestos(demandes = []) {
  const parResto = new Map();
  for (const d of demandes) {
    const v = d && d.details;
    if (!v || !v.commandeResto) continue;
    const c = (d.chrono || {}).simple || {};
    const a = minDe(c.arrivee);
    const p = minDe(c.prise);
    if (a == null || p == null || p < a) continue;
    const cle = v.commandeResto.cle;
    if (!parResto.has(cle)) parResto.set(cle, { cle, nom: d.nom || "Restaurant", fois: 0, total: 0, max: 0, longues: 0 });
    const x = parResto.get(cle);
    const m = p - a;
    x.fois += 1;
    x.total += m;
    x.max = Math.max(x.max, m);
    if (m >= 10) x.longues += 1;
  }
  return [...parResto.values()].map((x) => ({ ...x, moyenne: Math.round(x.total / x.fois) })).sort((a, b) => b.moyenne - a.moyenne);
}
