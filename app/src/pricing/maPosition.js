// OÙ JE SUIS (19 nov. 2026, 15h42) - regles pures - Rebecca Services
// « Je suis rentrée » / « Je sors », détection automatique à l'ouverture de l'appli (près de la maison = à la maison),
// « Tu es arrivée ? » près de l'adresse d'une étape, alerte de retard depuis la position actuelle.
import { kmEntre } from "./coursesGroupees.js";

export const RAYON_MAISON_KM = 0.15; // 150 m
export const RAYON_ARRIVEE_KM = 0.15;
export const PRECISION_MAX_M = 300; // au-delà, on demande une localisation plus précise

const aPos = (a) => !!a && Number.isFinite(a.lat) && Number.isFinite(a.lon);

// À la maison ou dehors, d'après la position (null si on ne sait pas)
export function ouSuisJe(ici, domicile) {
  if (!aPos(ici) || !aPos(domicile)) return null;
  return kmEntre(ici, domicile) <= RAYON_MAISON_KM ? "maison" : "dehors";
}

// Position arrondie (~100 m) : le trafic ne se recalcule pas à chaque petit mouvement
export const arrondir = (p) => (aPos(p) ? { lat: Math.round(p.lat * 1000) / 1000, lon: Math.round(p.lon * 1000) / 1000, label: "Ma position" } : null);

// Prochaine étape avec une adresse, pas encore faite, à partir de maintenant (fil = étapes du trafic)
export function prochaineEtape(fil = [], maintenantMin = 0) {
  return [...fil]
    .filter((e) => aPos(e.adresse) && !e.fait && ["arret", "tache"].includes(e.genre) && (e.min >= maintenantMin - 10 || (e.souple && e.ancreMin >= maintenantMin - 10)))
    .sort((a, b) => a.min - b.min)[0] || null;
}

// « Tu es arrivée ? » : une étape pas faite, à moins de 150 m, prévue entre 45 min avant et 60 min après maintenant
export function etapeIci(fil = [], ici = null, maintenantMin = 0) {
  if (!aPos(ici)) return null;
  return [...fil]
    // 20 nov. 2026 : une course cliente ne demande « Tu es arrivée ? » qu'après « 🚗 Partie » (ex. départ de chez moi)
    .filter((e) => !(e.demandeId && e.sorte === "prise" && !e.partie))
    .filter((e) => e.genre === "arret" && aPos(e.adresse) && !e.fait && e.min >= maintenantMin - 45 && e.min <= maintenantMin + 60 && kmEntre(ici, e.adresse) <= RAYON_ARRIVEE_KM)
    // 22 nov. 2026, 14h21 (Rebecca chez Alexia) : deux étapes au même endroit (déposer Joy et Liel à 14h10, prendre
    // Shyrel à 14h15) -> la carte sautait sur « Prendre Shyrel » (la plus proche de l'heure) et « Enfants déposés »
    // était oublié. Maintenant on finit d'abord l'étape la plus ancienne pas encore faite.
    .sort((a, b) => a.min - b.min)[0] || null;
}

// 20 nov. 2026 : déjà à l'adresse de l'étape (moins de 150 m) -> pas de trajet, pas de retard, pas de Waze
export const dejaSurPlace = (ici, etape) => aPos(ici) && !!etape && aPos(etape.adresse) && kmEntre(ici, etape.adresse) <= RAYON_ARRIVEE_KM;

// Arrivée prévue depuis ici et retard éventuel (minutes de route connues)
export function bilanArrivee(etape, minutesRoute, maintenantMin, marge = 5) {
  if (!etape || !(minutesRoute >= 0)) return null;
  const arrivee = maintenantMin + Math.max(1, Math.round(minutesRoute));
  // 5 déc. 2026 (Rebecca : « retard de 26 min » à Ra'anana alors qu'elle était à l'heure) : l'heure d'une adresse
  // souple est calculée ; le vrai rendez-vous est l'adresse principale (ancreMin), atteinte versAncre minutes après
  if (etape.souple && Number.isFinite(etape.ancreMin) && Number.isFinite(etape.versAncre)) {
    const retard = Math.max(0, arrivee + etape.versAncre - etape.ancreMin);
    return { arrivee, retard, partirAvant: etape.ancreMin - etape.versAncre - Math.round(minutesRoute) - marge, aLHeure: retard === 0 };
  }
  const retard = Math.max(0, arrivee - etape.min);
  const partirAvant = etape.min - Math.round(minutesRoute) - marge;
  return { arrivee, retard, partirAvant, aLHeure: retard === 0 };
}

export const messageRetardCliente = (nom, minutes) => {
  const prenom = String(nom || "").trim().split(/\s+/)[0];
  return `Bonjour${prenom ? " " + prenom : ""}, c'est Rebecca 🚗 J'aurai environ ${minutes} minutes de retard, j'arrive au plus vite. Merci de votre compréhension 🙏`;
};
