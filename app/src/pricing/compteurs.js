// Compteurs du menu calculés hors de React (4 déc. 2026, point 9 bis) — testés dans tests/compteurs.test.mjs
import { lireProspects, relancesAFaire, rdvAVenir } from "./prospection.js";
import { normaliserIncident } from "./coursiers.js";

// Relances à faire (du jour ou en retard) + rendez-vous du jour ; auteur = uid d'un coéquipier (ses prospects seulement)
export function compteProspection(docs, aujourdhui, auteur = "") {
  let l = lireProspects(docs || []);
  if (auteur) l = l.filter((p) => p.par === auteur);
  const ids = new Set([...relancesAFaire(l, aujourdhui).map((x) => x.p.id), ...rdvAVenir(l, aujourdhui).filter((p) => p.rdv.date === aujourdhui).map((p) => p.id)]);
  return ids.size;
}
// Incidents coursiers à traiter (ouverts ou en vérification)
export function incidentsOuverts(json) {
  try { return (JSON.parse(json || "[]") || []).map(normaliserIncident).filter((x) => ["ouvert", "en_verification"].includes(x.statut)).length; } catch { return 0; }
}
