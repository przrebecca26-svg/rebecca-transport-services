// ÉTUDE DE PRIX INTERNE (2 déc. 2026, Rebecca, 1er déc. 20h09-20h12) - jamais montrée aux clientes, jamais publiée.
// « Je ne veux plus jamais avoir uniquement la mention Sur devis lorsqu'un itinéraire valide a été calculé. »
// « Le seuil minimum de rentabilité d'un trajet dédié ne doit pas devenir automatiquement mon tarif commercial. »
// Pour toute distance (tout Israël, départ de Netanya ou d'ailleurs) : coût réel, minimum rentable, et trois niveaux
// de prix À COMPARER (express dédiée, standard optimisable, économique groupée). Rien n'est validé : Rebecca choisit.
import { TARIFS } from "./config.js";

export const ETUDE_DEFAUT = {
  coutKm: 1.3, // carburant + usure (Réglages rentabilité)
  seuilHeure: 40, // en dessous : alerte rouge (minimum rentable)
  objectifHeure: 60, // express dédiée : objectif complet
  standardHeure: 55, // standard : objectif un peu plus bas, retour à vide partagé à moitié
  partRetourStandard: 0.5,
  // économique groupée : la livraison s'ajoute à une tournée ; on paie le détour et le temps de dépose
  detourPart: 0.25, minutesManutention: 10, planchersEconomique: [{ kmMax: 15, prix: 35 }, { kmMax: 40, prix: 50 }, { kmMax: 80, prix: 65 }, { kmMax: 120, prix: 85 }], // au-delà : TARIFS.longueDistance (90 ₪ après 120 km, validé le 3 déc., réglable)
  surPlace: { livraison: 10, transport: 5, aeroport: 10, courses: 30, demenagement: 45, hatan_kala: 15, mise_a_disposition: 0 },
};
const arrondi5 = (x) => Math.ceil(x / 5) * 5;
const arrondi10 = (x) => Math.ceil(x / 10) * 10;
const ld = (t = TARIFS) => t.longueDistance || { economiqueMinimum: 90, economiqueKmMinimum: 120 };
// Minimum de la formule Économique : paliers jusqu'à 120 km, puis le minimum réglable (90 ₪, repère Beer Sheva)
export function plancherEconomique(km, p = ETUDE_DEFAUT, t = TARIFS) {
  const L = ld(t);
  if (km > L.economiqueKmMinimum) return L.economiqueMinimum;
  const paliers = p.planchersEconomique.filter((x) => Number.isFinite(x.kmMax));
  const pal = paliers.find((x) => km <= x.kmMax);
  return (pal || paliers[paliers.length - 1] || { prix: L.economiqueMinimum }).prix;
}
const n = (x) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Number(x) : 0);

// Couleurs de rentabilité (décision du 1er déc. 2026) : vert ≥ 60, jaune 55-60, orange 40-55, rouge < 40 ₪/h
export function couleurHeure(parHeure) {
  if (parHeure == null) return "gris";
  if (parHeure >= 60) return "vert";
  if (parHeure >= 55) return "jaune";
  if (parHeure >= 40) return "orange";
  return "rouge";
}

// trajet : { km, minutes } de la course ; approche/retour : trajets à vide (défaut : départ de Netanya, retour à vide = même trajet)
export function etudierPrix({ service = "livraison", km, minutes, kmApproche = 0, minApproche = 0, kmRetour = null, minRetour = null, prixCalcule = null, prixManuel = null, allerRetour = false } = {}, p = ETUDE_DEFAUT) {
  const k = n(km), m = n(minutes) || (k / 50) * 60;
  if (!k) return null;
  const kR = kmRetour == null ? k : n(kmRetour), mR = minRetour == null ? m : n(minRetour);
  const kA = n(kmApproche), mA = n(minApproche);
  const surPlace = p.surPlace[service] != null ? p.surPlace[service] : 10;
  // Aller-retour client : la voiture revient avec la cliente, pas de retour à vide en plus
  const kmTotal = allerRetour ? kA + 2 * k + kA : kA + k + kR;
  const minTotal = allerRetour ? mA + 2 * m + mA + surPlace : mA + m + mR + surPlace;
  const cout = Math.round(kmTotal * p.coutKm);
  const heures = minTotal / 60;
  const minimumRentable = arrondi5(cout + p.seuilHeure * heures);
  const express = arrondi5(cout + p.objectifHeure * heures);
  const kmStd = allerRetour ? kmTotal : kA + k + p.partRetourStandard * kR;
  const minStd = allerRetour ? minTotal : mA + m + p.partRetourStandard * mR + surPlace;
  const standard = arrondi5(kmStd * p.coutKm + p.standardHeure * (minStd / 60));
  const kmEco = p.detourPart * k, minEco = p.detourPart * m + p.minutesManutention;
  const plancher = plancherEconomique(k, p);
  // le minimum ne remplace jamais le calcul : on garde le plus élevé des deux (décision du 3 déc., 17 h 48)
  const economique = Math.max(plancher, arrondi5(kmEco * p.coutKm + p.objectifHeure * (minEco / 60)));
  const evaluer = (prix, c = cout, mn = minTotal) => {
    if (!(prix > 0)) return null;
    const gain = Math.round(prix - c);
    const parHeure = Math.round((gain * 60) / mn);
    return { prix, gain, parHeure, couleur: couleurHeure(parHeure) };
  };
  const calcule = evaluer(n(prixCalcule));
  const manuel = evaluer(n(prixManuel));
  const retenu = manuel || calcule;
  const alertes = [];
  if (retenu && retenu.couleur === "rouge") alertes.push(`Pas rentable en course dédiée : ${retenu.parHeure} ₪/h (minimum ${p.seuilHeure} ₪/h). Propose plutôt la formule économique groupée ou regroupe avec une autre course dans le même secteur.`);
  if (k > 50 && !allerRetour && service === "livraison") alertes.push("Longue distance : idéale à regrouper (tournée du secteur) ; en express, le retour à vide coûte autant que l'aller.");
  return {
    km: k, minutes: Math.round(m), kmTotal: Math.round(kmTotal * 10) / 10, minTotal: Math.round(minTotal), cout, minimumRentable,
    niveaux: [
      { id: "express", nom: "Express dédiée", delai: "Départ immédiat ou à l'heure choisie", ...evaluer(express) },
      { id: "standard", nom: "Standard optimisable", delai: "Dans la journée, retour à vide partagé", ...evaluer(standard, Math.round(kmStd * p.coutKm), minStd), note: "Rentable si la moitié du retour sert à une autre course" },
      { id: "economique", nom: "Économique groupée", delai: "48 à 72 h, dans une tournée du secteur", prix: economique, gainMarginal: Math.round(economique - kmEco * p.coutKm), parHeureMarginal: Math.round(((economique - kmEco * p.coutKm) * 60) / minEco) },
    ],
    calcule, manuel, alertes,
  };
}

// Prix de livraison au-delà du dernier palier : prolongement de la grille (2 déc. 2026) - estimation INTERNE seulement
export function livraisonProlongee(km, t = TARIFS) {
  const pal = (t.livraison && t.livraison.paliers) || [];
  const dernier = pal[pal.length - 1];
  if (!dernier || !(km > dernier.kmMax)) return null;
  return arrondi5(dernier.prix + (km - dernier.kmMax) * ((t.transport && t.transport.auDelaParKm) || 4));
}

// RENTABILITÉ RÉELLE D'UNE TOURNÉE ÉCONOMIQUE (3 déc. 2026, 17 h 48 : « je ne veux pas de prestations vendues à perte »)
// Une tournée vers un secteur lointain coûte l'aller ET le retour à vide ; elle n'est rentable qu'à partir d'un nombre
// d'envois. Rebecca ne confirme la tournée qu'à partir de ce seuil (la formule Économique part « à la prochaine
// tournée confirmée ») ou quand l'envoi s'ajoute à une course déjà payée dans ce secteur.
export function tourneeSecteur({ km, minutes, prixParEnvoi, envois, coutKm = 1.3, manutentionMinutes = 10, pauseMinutes = 0, frais = 0 }) {
  const k = n(km), m = n(minutes) || (k / 50) * 60, e = Math.max(0, Math.round(Number(envois) || 0));
  if (!k) return null;
  const kmTotal = 2 * k, minTotal = 2 * m + n(pauseMinutes) + e * n(manutentionMinutes);
  const cout = Math.round(kmTotal * coutKm + n(frais));
  const recette = Math.round(n(prixParEnvoi) * e);
  const gain = recette - cout;
  const parHeure = Math.round((gain * 60) / minTotal);
  return { envois: e, kmTotal: Math.round(kmTotal), minTotal: Math.round(minTotal), cout, recette, gain, parHeure, couleur: couleurHeure(parHeure) };
}
// Nombre d'envois à partir duquel la tournée atteint ce gain par heure (null si jamais, même avec 40 envois)
export function seuilEnvois(base, heure) {
  for (let e = 1; e <= 40; e++) {
    const r = tourneeSecteur({ ...base, envois: e });
    if (r && r.parHeure >= heure) return e;
  }
  return null;
}
// Étude Économique d'une distance (hors Eilat) : marge si l'envoi s'ajoute à une course, seuils d'une tournée dédiée au secteur
export function rentabiliteEconomique(km, minutes, prix, p = ETUDE_DEFAUT) {
  const base = { km, minutes, prixParEnvoi: prix, coutKm: p.coutKm, manutentionMinutes: p.minutesManutention };
  if (!n(km) || !n(prix)) return null;
  return { prix, seuilMinimum: seuilEnvois(base, p.seuilHeure), seuilObjectif: seuilEnvois(base, p.objectifHeure), exemples: [3, 5, 8, 10].map((e) => tourneeSecteur({ ...base, envois: e })) };
}

/* ---------- EILAT (3 déc. 2026, 17 h 48) : calcul à part, estimation indicative, devis définitif par Rebecca ---------- */
export const eilatParams = (t = TARIFS) => ({ kmDetection: 300, coutKm: 1.3, heureDediee: 60, heureMinimum: 40, pauseMinutes: 0, fraisSupplementaires: 0, manutentionMinutes: 10, envoisTournee: 8, margeFourchette: 0.1, ...(t.eilat || {}) });
export const estEilat = (km, t = TARIFS) => n(km) >= eilatParams(t).kmDetection;
// Dédiée : la voiture fait l'aller et revient à vide (kmApproche si le départ n'est pas à Netanya).
// Économique : la tournée (aller, retour à vide, remises) se partage entre les envois regroupés.
export function estimationEilat({ km, minutes, kmApproche = 0, minApproche = 0, envois = null } = {}, t = TARIFS) {
  const P = eilatParams(t);
  const k = n(km), m = n(minutes) || (k / 50) * 60;
  if (!k) return null;
  const kA = n(kmApproche), mA = n(minApproche);
  const kmDed = kA + 2 * k + kA, minDed = mA + 2 * m + mA + P.pauseMinutes + P.manutentionMinutes;
  const coutDed = Math.round(kmDed * P.coutKm + P.fraisSupplementaires);
  const prixDed = arrondi5(coutDed + P.heureDediee * (minDed / 60));
  const minimumDed = arrondi5(coutDed + P.heureMinimum * (minDed / 60));
  const e = Math.max(1, Math.round(n(envois) || P.envoisTournee));
  const base = { km: k, minutes: m, coutKm: P.coutKm, manutentionMinutes: P.manutentionMinutes, pauseMinutes: P.pauseMinutes, frais: P.fraisSupplementaires };
  const tour = tourneeSecteur({ ...base, prixParEnvoi: 0, envois: e });
  const parEnvoi = arrondi5((tour.cout + P.heureDediee * (tour.minTotal / 60)) / e);
  const avec = (prix) => ({ ...base, prixParEnvoi: prix });
  return {
    km: k, minutes: Math.round(m),
    dediee: { prix: prixDed, prixMax: arrondi10(prixDed * (1 + P.margeFourchette)), minimum: minimumDed, cout: coutDed, kmTotal: Math.round(kmDed), minTotal: Math.round(minDed) },
    economique: { parEnvoi, parEnvoiMax: arrondi10(parEnvoi * (1 + P.margeFourchette)), envois: e, coutTournee: tour.cout, minTournee: tour.minTotal,
      seuilMinimum: seuilEnvois(avec(parEnvoi), P.heureMinimum), seuilObjectif: seuilEnvois(avec(parEnvoi), P.heureDediee),
      simulation: [4, 6, 8, 10, 12].map((x) => tourneeSecteur({ ...avec(parEnvoi), envois: x })) },
    params: P,
  };
}

// LONGUE DISTANCE CÔTÉ CLIENT (3 déc. 2026, référence commerciale §4, validée) : la cliente voit toujours un montant
// calculé, avec les 3 formules du moteur du Devis rapide. Eilat (17 h 48) : 2 formules (dédiée, Économique groupée)
// en ESTIMATION INDICATIVE (fourchette) ; la demande part en devis, Rebecca ajuste et valide le devis définitif.
export const KM_EILAT = 300;
export const FORMULES_LD = {
  express: { nom: "Express", delai: "Livraison dédiée, au plus vite" },
  standard: { nom: "Standard", delai: "Trajet optimisé, quand un retour est déjà confirmé" },
  economique: { nom: "Économique", delai: "Tournée groupée par secteur, à la prochaine tournée confirmée" },
};
export const FORMULES_EILAT = {
  express: { nom: "Eilat, livraison dédiée", delai: "Estimation indicative : aller dédié et retour à vide compris" },
  economique: { nom: "Eilat, Économique groupée", delai: "Estimation indicative par envoi : départ quand la tournée vers Eilat est complète" },
};
export function formulesLongueDistance(km, minutes, p = ETUDE_DEFAUT, t = TARIFS) {
  if (estEilat(km, t)) {
    const e = estimationEilat({ km, minutes }, t);
    if (!e) return [];
    return [
      { id: "express", ...FORMULES_EILAT.express, prix: e.dediee.prix, prixMax: e.dediee.prixMax, indicatif: true, note: "" },
      { id: "economique", ...FORMULES_EILAT.economique, prix: e.economique.parEnvoi, prixMax: e.economique.parEnvoiMax, indicatif: true, note: "" },
    ];
  }
  const e = etudierPrix({ service: "livraison", km, minutes }, p);
  if (!e) return [];
  return e.niveaux.map((x) => ({ id: x.id, ...FORMULES_LD[x.id], prix: x.prix, note: "" }));
}
export const texteFourchette = (f) => (f && f.indicatif && f.prixMax > f.prix ? `${f.prix} à ${f.prixMax} ₪` : f && f.prix ? `${f.prix} ₪` : "");
