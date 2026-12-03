// POINT 6 DE LA FEUILLE DE ROUTE (3 déc. 2026) : cohérence admin ↔ grilles PDF ↔ moteur de réservation
import { test, egal, vrai, section } from "./outils.mjs";
import { TARIFS } from "../src/pricing/config.js?coherence";
import { calculer } from "../src/pricing/engine.js";
import * as S from "../src/pricing/supportsCommerciaux.js";
import { TARIFS_EDITABLES, TARIFS_DEPART, valeurTarif, CATALOGUE_DEPART } from "../src/pricing/catalogue.js";
import { formulesLongueDistance, estimationEilat } from "../src/pricing/etudePrix.js";
import { GRILLE_DEPART } from "./grilleDigitalDepart.mjs";

section("Cohérence des tarifs (admin, grilles, moteur)");
const base = { date: "2026-12-08", heure: "10:00" };
const lignes = (g) => g.sections.flatMap((s) => s.lignes.map((l) => `${l.libelle} = ${l.valeur}`.replace(/[  ]/g, " ")));
test("admin : chaque réglage de Réglages › Tarifs part de la valeur du moteur", () => {
  for (const c of TARIFS_EDITABLES) egal(TARIFS_DEPART[c.chemin], valeurTarif(c.chemin), c.chemin);
});
test("livraison : le moteur donne le prix de chaque palier de la grille", () => {
  for (const p of TARIFS.livraison.paliers) egal(calculer({ ...base, service: "livraison", aller: { km: p.kmMax, minutes: p.kmMax * 2 } }, TARIFS).total, p.prix, `livraison ${p.kmMax} km`);
});
test("transport : le moteur donne le prix de chaque palier de la grille", () => {
  for (const p of TARIFS.transport.paliers) egal(calculer({ ...base, service: "transport", aller: { km: p.kmMax, minutes: p.kmMax * 2 }, zoneDepart: "netanya" }, TARIFS).total, p.prix, `transport ${p.kmMax} km`);
});
test("grille PDF coursier / transport : les montants affichés sont ceux des paliers du moteur", () => {
  const l = lignes(S.grilleCoursierTransport(TARIFS)).join("\n");
  for (const p of TARIFS.transport.paliers.concat(TARIFS.livraison.paliers)) vrai(l.includes(`${p.prix} ₪`), `${p.prix} ₪`);
  vrai(l.includes("Hadera = 110 ₪"));
});
test("longue distance : repères de la grille = formules calculées par le moteur", () => {
  const sec = S.grilleCoursierTransport(TARIFS).sections.find((s) => /longue distance/i.test(s.titre));
  const val = (nom) => sec.lignes.find((x) => x.libelle.includes(nom)).valeur;
  egal(val("Ashdod"), formulesLongueDistance(68.6, 55).map((f) => f.prix).join(" / ") + " ₪");
  egal(val("Beer Sheva"), formulesLongueDistance(150, 105).map((f) => f.prix).join(" / ") + " ₪");
  const e = estimationEilat({ km: 360, minutes: 240 }, TARIFS);
  vrai(val("Eilat").includes(`${e.economique.parEnvoi} à ${e.economique.parEnvoiMax} ₪ par envoi`));
});
test("catalogue Slim & Lift : le drainage apparaît dans la grille Beauté dès qu'il est dans le catalogue", () => {
  const p = S.prestationsAffichees("slim", [], CATALOGUE_DEPART);
  vrai(p.some((x) => x.nom === "Drainage" && x.prix === 250 && x.dureeMinutes === 60));
});
test("Digital pros : formules du comparatif = grille de départ (aucun réglage différent en ligne)", () => {
  egal([GRILLE_DEPART.vitrine.creation, GRILLE_DEPART.vitrine.mois, GRILLE_DEPART.business.creation, GRILLE_DEPART.business.mois, GRILLE_DEPART.packPro.creation, GRILLE_DEPART.packPro.mois], [490, 59, 990, 99, 890, 59]);
});
