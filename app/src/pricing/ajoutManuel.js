// AJOUT MANUEL (espace prive) : regles pures, sans acces internet ni base de donnees - Rebecca Services
// Lot B, seance B7 : courses faites ou prevues en dehors du site (WhatsApp, pub Facebook, telephone...)
// et pre-fiches clients (clientsAdmin/{cle}, jamais visibles du client).
//
// Choix valides par Rebecca le 9 nov. 2026 :
//  - une course peut etre ajoutee apres coup (date passee) : elle compte a la date de la course ;
//  - argent recu > prix convenu : la difference est un pourboire (hors chiffre d'affaires) ;
//  - origine du client notee (WhatsApp, pub Facebook...) ;
//  - message de remerciement pret a envoyer (WhatsApp ou e-mail), c'est Rebecca qui appuie sur « Envoyer » ;
//  - fusion avec le compte cree plus tard : par le numero de telephone (pricing/clients.js).

import { SERVICES } from "../services.js";
import { TARIFS } from "./config.js";
import { telNormalise } from "./clients.js";

export { SITE } from "../site.js";
import { SITE } from "../site.js";
export const CODE_BIENVENUE = "BIENVENUE10";

export const ORIGINES = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "facebook", label: "Pub Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "bouche", label: "Bouche-à-oreille" },
  { id: "fidele", label: "Cliente fidèle" },
  { id: "autre", label: "Autre" },
];
export const LIBELLE_ORIGINE = { site: "Site", ...Object.fromEntries(ORIGINES.map((o) => [o.id, o.label])) };

const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const HEURE_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cents = (x) => Math.round(x * 100) / 100;

// "65", "65,5", " 60 " -> nombre ; vide ou invalide -> null
export function lireMontant(s) {
  const t = String(s == null ? "" : s).trim().replace(",", ".");
  const n = Number(t);
  return t !== "" && Number.isFinite(n) ? cents(n) : null;
}

// Adresses demandees selon le service : memes cles que les formulaires du site (agenda, enchainement, Waze)
export function champsAdresses(service) {
  switch (service) {
    case "livraison":
      return [{ cle: "recuperation", label: "Adresse de récupération" }, { cle: "livraison", label: "Adresse de livraison" }];
    case "courses":
      return [{ cle: "livraison", label: "Adresse de livraison" }];
    case "ramassage":
      return [{ cle: "domicile", label: "Domicile" }, { cle: "ecole", label: "École" }];
    case "aeroport":
      return [{ cle: "adresse", label: "Adresse (domicile, hôtel…)" }];
    case "attente":
      return [{ cle: "depart", label: "Lieu de rendez-vous" }];
    default:
      return [{ cle: "depart", label: "Départ" }, { cle: "arrivee", label: "Arrivée" }];
  }
}

// Argent recu : la part au-dela du prix convenu est un pourboire (si Rebecca le confirme)
export function repartirPaiement(prix, recu, avecPourboire = true) {
  const p = Number(prix) || 0;
  const r = Number(recu) || 0;
  if (r <= 0) return { paiement: 0, pourboire: 0 };
  if (avecPourboire && p > 0 && r > p) return { paiement: cents(p), pourboire: cents(r - p) };
  return { paiement: cents(r), pourboire: 0 };
}

// Etat propose selon la date : passee = deja faite, future = a faire (aujourd'hui : au choix)
export function etatPropose(date, aujourdhui, actuel) {
  if (actuel === "devis" || actuel === "propose") return actuel; // 4 déc. 2026 : un devis en attente reste un devis, quelle que soit la date
  if (!DATE_OK.test(date || "")) return actuel;
  if (date < aujourdhui) return "faite";
  if (date > aujourdhui) return "afaire";
  return actuel;
}

/* ---------- Client ---------- */

export const cleTel = (telephone) => {
  const t = telNormalise(telephone);
  return t ? "tel_" + t : "";
};

// c : { prenom, nom, telephone, email, adresse }
export function validerClient(c) {
  if (!String(c.prenom || "").trim()) return "Indique au moins le prénom.";
  if (!telNormalise(c.telephone)) return "Indique un numéro de téléphone valide.";
  const email = String(c.email || "").trim();
  if (email && !EMAIL_OK.test(email)) return "L'adresse e-mail n'est pas valide.";
  return "";
}

// Donnees de la pre-fiche (clientsAdmin/{cle}) ; seuls les champs remplis sont ecrits (rien n'est efface)
export function donneesPreFiche(c, origine) {
  const res = { preFiche: true };
  const champs = { prenom: 60, nom: 60, telephone: 20, email: 120, adresse: 300 };
  for (const [k, max] of Object.entries(champs)) {
    const v = String(c[k] || "").trim().slice(0, max);
    if (v) res[k] = k === "email" ? v.toLowerCase() : v;
  }
  if (origine && LIBELLE_ORIGINE[origine]) res.origine = origine;
  // Adulte (18 ans et plus) ou enfant (mineur) - 12 nov. 2026
  if (c.age === "adulte" || c.age === "enfant") res.age = c.age;
  return res;
}

/* ---------- Course ---------- */

// f : { service, date, heure, prix, etat ("afaire"|"faite"), recu, moyen }
export function validerCourse(f, aujourdhui, { famille = false } = {}) {
  if (!SERVICES.some((s) => s.id === f.service)) return "Choisis le service.";
  if (!DATE_OK.test(f.date || "")) return "Indique la date de la course.";
  if (!HEURE_OK.test(f.heure || "")) return "Indique l'heure de la course.";
  const prix = lireMontant(f.prix);
  // 26 nov. 2026 : une course Famille peut être offerte (0 ₪, règles v39)
  if (prix == null || prix < 0 || prix > 20000 || (prix === 0 && !famille)) return famille ? "Indique le prix (0 = offert)." : "Indique le prix convenu, en shekels.";
  if (f.etat === "faite" && f.date > aujourdhui) return "Une course déjà faite ne peut pas être à une date future.";
  if ((f.etat === "devis" || f.etat === "propose") && f.date < aujourdhui) return "Un devis en attente doit être pour aujourd'hui ou plus tard.";
  if (f.etat === "afaire" && f.date < aujourdhui) return "Cette date est passée : choisis « Déjà faite ».";
  const recu = lireMontant(f.recu);
  if (String(f.recu || "").trim() && (recu == null || recu < 0 || recu > 100000)) return "Le montant reçu n'est pas valide.";
  if (recu > 0 && !TARIFS.moyensPaiement.includes(f.moyen)) return "Choisis le moyen de paiement.";
  return "";
}

const titreDe = (service) => (SERVICES.find((s) => s.id === service) || {}).titre || service;

// Adresse saisie -> objet { label, lat?, lon? } propre (ou null)
const adresseNette = (a) => {
  if (!a || !String(a.label || "").trim()) return null;
  const r = { label: String(a.label).trim().slice(0, 300) };
  if (typeof a.lat === "number" && typeof a.lon === "number") {
    r.lat = a.lat;
    r.lon = a.lon;
  }
  return r;
};

// Details de la course (memes cles que le site)
export function detailsCourse(f) {
  // Formulaire du « Devis rapide » (vol, bagages, aller-retour...) garde avec la course (16 nov. 2026)
  const det = f.formulaire && typeof f.formulaire === "object" ? { ...f.formulaire } : {};
  for (const { cle } of champsAdresses(f.service)) {
    const a = adresseNette(f.adresses && f.adresses[cle]);
    if (a) det[cle] = a;
  }
  if (f.service === "aeroport") det.direction = f.direction === "depuis" ? "depuis" : "vers";
  if (f.service === "aeroport") {
    if (typeof f.numeroVol === "string") { const n = f.numeroVol.trim().toUpperCase().slice(0, 12); if (n) det.numeroVol = n; else delete det.numeroVol; }
    if (typeof f.heureVol === "string") { if (HEURE_OK.test(f.heureVol)) det.heureVol = f.heureVol; else delete det.heureVol; }
    if (typeof f.volInterieur === "boolean") det.volInterieur = f.volInterieur;
  }
  // 5 déc. 2026 (Rebecca, en route vers Ra'anana) : les autres adresses de la course, comme sur le site
  // (nbEtapes, etape1..3, etapeNom1..3) : elles entrent dans « Prochaine », le trafic de la journée et Waze.
  if ((f.service === "transport" || f.service === "aeroport") && Array.isArray(f.etapes)) {
    const l = f.etapes.map((e) => ({ adresse: adresseNette(e && e.adresse), nom: String((e && e.nom) || "").trim().slice(0, 80), tel: String((e && e.tel) || "").trim().slice(0, 30) })).filter((e) => e.adresse).slice(0, 3);
    for (const k of [1, 2, 3]) { delete det["etape" + k]; delete det["etapeNom" + k]; delete det["etapeTel" + k]; }
    det.nbEtapes = String(l.length);
    l.forEach((e, i) => { det["etape" + (i + 1)] = e.adresse; if (e.nom) det["etapeNom" + (i + 1)] = e.nom; if (e.tel) det["etapeTel" + (i + 1)] = e.tel; });
    // 5 déc. 2026 : l'heure convenue est celle de quelle adresse ? (vide = la 1re sur la route, calculée)
    delete det.heurePour;
    if (l.length && (f.heurePour === "adresse" || f.heurePour === "depart" || /^etape[1-3]$/.test(f.heurePour || "")) && det[f.heurePour]) det.heurePour = f.heurePour;
  }
  if (f.service === "courses" && String(f.magasin || "").trim()) det.magasin = String(f.magasin).trim().slice(0, 120);
  // Aller-retour (16 nov. 2026) : le retour est garde pour l'agenda, meme un autre jour
  if ((f.service === "aeroport" || f.service === "transport") && f.typeTrajet === "ar" && DATE_OK.test(f.dateRetour || "") && HEURE_OK.test(f.heureRetour || "")) {
    det.typeTrajet = "ar";
    det.dateRetour = f.dateRetour;
    det.heureRetour = f.heureRetour;
  }
  // Detail du « Devis rapide » (aller-retour, vol, bagages, detail du tarif) : 16 nov. 2026
  if (typeof f.detailDevis === "string" && f.detailDevis.trim()) det.detailDevis = f.detailDevis.trim().slice(0, 3000);
  return det;
}

// Texte « Demande complete » affiche dans l'onglet Demandes
function texteCourse(c, f, det, origine) {
  const lignes = [f.etat === "devis" || f.etat === "propose" ? "DEVIS ENVOYÉ — en attente de la réponse du client (ajouté à la main par Rebecca)." : "Course ajoutée à la main par Rebecca."];
  if (origine) lignes.push("Origine du client : " + (LIBELLE_ORIGINE[origine] || origine));
  if (f.service === "aeroport") lignes.push(det.direction === "depuis" ? "Depuis l'aéroport" : "Vers l'aéroport");
  for (const { cle, label } of champsAdresses(f.service)) if (det[cle]) lignes.push(`${label} : ${det[cle].label}`);
  for (const k of [1, 2, 3]) if (Number(det.nbEtapes) >= k && det["etape" + k]) lignes.push(`Autre adresse en route : ${det["etape" + k].label}${det["etapeNom" + k] ? " (" + det["etapeNom" + k] + ")" : ""}`);
  if (det.magasin) lignes.push("Magasin : " + det.magasin);
  if (det.typeTrajet === "ar") lignes.push(`Retour : ${det.dateRetour} à ${det.heureRetour}`);
  const notes = String(f.notes || "").trim();
  if (notes) lignes.push("", notes);
  return lignes.join("\n").slice(0, 5000);
}

// La demande a enregistrer (sans creeLe / majLe, ajoutes au moment de l'ecriture)
// trajet : { km, minutes } calcule si deux adresses ont une position, sinon null
export function construireDemande(c, f, origine, trajet = null) {
  const prix = lireMontant(f.prix);
  const recu = lireMontant(f.recu) || 0;
  const { pourboire } = f.etat === "faite" ? repartirPaiement(prix, recu, f.pourboireConfirme !== false) : { pourboire: 0 };
  const det = detailsCourse(f);
  const d = {
    service: f.service,
    serviceTitre: titreDe(f.service),
    date: f.date,
    heure: f.heure,
    nom: `${String(c.prenom || "").trim()} ${String(c.nom || "").trim()}`.trim().slice(0, 100),
    telephone: String(c.telephone || "").trim().slice(0, 30),
    moyenPaiement: TARIFS.moyensPaiement.includes(f.moyen) ? f.moyen : TARIFS.moyensPaiement[0],
    prixEstime: null,
    prixFinal: prix,
    surDevis: false,
    kmEstime: trajet && typeof trajet.km === "number" ? trajet.km : null,
    minutesEstimees: trajet && typeof trajet.minutes === "number" ? trajet.minutes : null,
    details: det,
    message: texteCourse(c, f, det, origine),
    // 4 déc. 2026 : « Devis en attente » = demande « en attente » (règles v49), acceptée ensuite dans Demandes
    statut: f.etat === "faite" ? "terminee" : f.etat === "devis" || f.etat === "propose" ? "en attente" : "acceptee",
    source: "manuel",
  };
  if (origine && LIBELLE_ORIGINE[origine]) d.origine = origine;
  if (pourboire > 0) d.pourboire = pourboire;
  return d;
}

// Paiement a enregistrer avec la course (ou null). Course faite : date de la course ; a faire : aujourd'hui.
export function paiementCourse(f, resId, aujourdhui) {
  const prix = lireMontant(f.prix);
  const recu = lireMontant(f.recu) || 0;
  const { paiement } = f.etat === "faite" ? repartirPaiement(prix, recu, f.pourboireConfirme !== false) : repartirPaiement(prix, recu, false);
  if (paiement <= 0) return null;
  return { kind: "paiement", resId, date: f.etat === "faite" ? f.date : aujourdhui, montant: paiement, moyen: f.moyen };
}

/* ---------- Message de remerciement ---------- */

export const prenomDe = (nomComplet) => String(nomComplet || "").trim().split(/\s+/)[0] || "";

export function messageRemerciement(prenom, site = SITE) {
  const bonjour = prenom ? `Bonjour ${prenom}, merci pour votre confiance 🙏` : "Bonjour, merci pour votre confiance 🙏";
  return [
    bonjour,
    `Retrouvez toutes mes activités sur mon site : ${site}`,
    "et sur Instagram @rebecca_services.",
    `Créez votre compte avec ce numéro de téléphone et profitez du code ${CODE_BIENVENUE} (-10 ₪ sur votre prochaine réservation).`,
    "À bientôt, Rebecca",
  ].join("\n");
}

export function lienEmail(email, prenom, site = SITE) {
  const e = String(email || "").trim();
  if (!EMAIL_OK.test(e)) return null;
  const enc = encodeURIComponent;
  return `mailto:${e}?subject=${enc("Merci pour votre confiance - Rebecca Services")}&body=${enc(messageRemerciement(prenom, site))}`;
}

/* ---------- Devis en plusieurs étapes (4 déc. 2026, Rebecca : trajet Netanya → Ra'anana → Tel-Aviv → aéroport) ----------
   Rebecca compose son devis ligne par ligne : trajets de sa grille (prix depuis Netanya), arrêts sur la route, trajet
   à vide, ou une ligne libre. Chaque montant reste modifiable ; le total devient le prix convenu. */
export function lignesRapidesDevis(t = TARIFS) {
  const z = t.zones || {};
  const villes = Object.entries(z).filter(([id, v]) => id !== "netanya" && v && v.grilleB).map(([id, v]) => ({ id, libelle: `Netanya → ${v.nom}`, montant: v.grilleB.simple || v.minimum }));
  return [
    ...villes,
    { id: "arret", libelle: "Arrêt sur la route", montant: (t.arretsSupplementaires || {}).surLaRoute || 10 },
    { id: "arretNetanya", libelle: "Arrêt dans Netanya", montant: (t.arretsSupplementaires || {}).netanya || 10 },
  ];
}
export function totalLignesDevis(lignes = []) {
  return Math.round((lignes || []).reduce((s, l) => s + (Number(String(l.montant).replace(",", ".")) || 0), 0) * 100) / 100;
}
export function texteDevis({ lignes = [], etapes = "", date = "", heure = "" }) {
  const total = totalLignesDevis(lignes);
  const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
  return [
    `Devis${date ? ` pour le ${fr(date)}` : ""}${heure ? ` (prise en charge ${heure.replace(":", " h ")})` : ""}`,
    ...(String(etapes || "").trim() ? ["", String(etapes).trim()] : []),
    "",
    ...lignes.filter((l) => String(l.libelle || "").trim()).map((l) => `• ${String(l.libelle).trim()} : ${Number(String(l.montant).replace(",", ".")) || 0} ₪`),
    `Total : ${total} ₪ pour la voiture, bagages classiques inclus.`,
  ].join("\n").slice(0, 3000);
}
