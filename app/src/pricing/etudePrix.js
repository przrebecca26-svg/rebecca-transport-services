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
  detourPart: 0.25, minutesManutention: 10, planchersEconomique: [{ kmMax: 15, prix: 35 }, { kmMax: 40, prix: 50 }, { kmMax: 80, prix: 65 }, { kmMax: 120, prix: 85 }, { kmMax: Infinity, prix: 90 }], // 90 au-delà de 120 km : repère Beer Sheva validé (3 déc.),
  surPlace: { livraison: 10, transport: 5, aeroport: 10, courses: 30, demenagement: 45, hatan_kala: 15, mise_a_disposition: 0 },
};
const arrondi5 = (x) => Math.ceil(x / 5) * 5;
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
  const plancher = (p.planchersEconomique.find((x) => k <= x.kmMax) || { prix: 85 }).prix;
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

// LONGUE DISTANCE CÔTÉ CLIENT (3 déc. 2026, référence commerciale §4, validée) : la cliente voit toujours un montant
// calculé, avec les 3 formules du moteur du Devis rapide. Eilat, Économique : en attente de validation (pas de prix affiché).
export const KM_EILAT = 300;
export const FORMULES_LD = {
  express: { nom: "Express", delai: "Livraison dédiée, au plus vite" },
  standard: { nom: "Standard", delai: "Trajet optimisé, quand un retour est déjà confirmé" },
  economique: { nom: "Économique", delai: "Tournée groupée par secteur, à la prochaine tournée confirmée" },
};
export function formulesLongueDistance(km, minutes, p = ETUDE_DEFAUT) {
  const e = etudierPrix({ service: "livraison", km, minutes }, p);
  if (!e) return [];
  return e.niveaux.map((x) => {
    const eilat = x.id === "economique" && km >= KM_EILAT;
    return { id: x.id, ...FORMULES_LD[x.id], prix: eilat ? null : x.prix, note: eilat ? "Conditions en cours de finalisation pour Eilat" : "" };
  });
}
