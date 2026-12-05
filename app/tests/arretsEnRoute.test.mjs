// TESTS ADRESSES EN ROUTE DANS LA JOURNÉE (5 déc. 2026, 16 h 36 : Ra'anana oubliée)
import { test, egal, vrai, section } from "./outils.mjs";
import { etapesCourses, parcoursCourse } from "../src/pricing/traficMatin.js";
import { detailsCourse } from "../src/pricing/ajoutManuel.js";

section("Adresses en route (Prochaine, trafic, Waze)");
const frishman = { label: "Frishman St 9, Tel Aviv", lat: 32.0808, lon: 34.7695 };
const barIlan = { label: "35 Bar Ilan, Ra'anana", lat: 32.1848, lon: 34.8713 };
const course = { id: "c1", service: "aeroport", statut: "acceptee", date: "2026-12-05", heure: "17:20", nom: "Ichay", details: { adresse: frishman, direction: "vers", nbEtapes: "1", etape1: barIlan, etapeNom1: "sa fille" } };

test("Ra'anana avant Frishman, puis l'aéroport", () => {
  const e = etapesCourses([course]);
  egal(e.length, 3);
  vrai(e[0].adresse.label.includes("Bar Ilan"));
  vrai(e[0].texte.includes("sa fille"));
  egal(e[1].min, 17 * 60 + 20);
  vrai(e[1].adresse.label.includes("Frishman"));
  vrai(e[0].min < e[1].min && e[2].min > e[1].min);
  vrai(e[2].texte.includes("aéroport"));
  egal([e[0].cle, e[2].cle], ["c:c1:prise", "c:c1:depose"]);
});
test("course sans autre adresse : inchangée (2 étapes)", () => {
  const d = { ...course, details: { adresse: frishman, direction: "vers" } };
  egal(etapesCourses([d]).length, 2);
  egal(parcoursCourse(d), null);
});
test("ajout à la main : l'adresse en route est enregistrée comme sur le site", () => {
  const det = detailsCourse({ service: "aeroport", direction: "vers", adresses: { adresse: frishman }, etapes: [{ adresse: barIlan, nom: "sa fille" }, { adresse: null, nom: "" }] });
  egal([det.nbEtapes, det.etape1.label, det.etapeNom1], ["1", "35 Bar Ilan, Ra'anana", "sa fille"]);
});

import { bilanArrivee, prochaineEtape } from "../src/pricing/maPosition.js";
import { arretsDe } from "../src/pricing/coursesGroupees.js";
test("Ra'anana : heure souple, retard mesuré à Frishman", () => {
  const e = etapesCourses([course]);
  vrai(e[0].souple && e[0].ancreMin === 17 * 60 + 20);
  // 16 h 45, 19 min de route jusqu'à Ra'anana : on arrive à l'heure à Frishman si versAncre le permet
  const b = bilanArrivee(e[0], 19, 16 * 60 + 45);
  egal(b.retard, Math.max(0, 16 * 60 + 45 + 19 + e[0].versAncre - (17 * 60 + 20)));
  // passé son heure calculée, Ra'anana reste la prochaine étape tant que Frishman n'est pas passé
  egal(prochaineEtape(e.map((x) => ({ ...x })), 16 * 60 + 55).cle, "c:c1:prise");
});
test("Je suis arrivée à Ra'anana : la suivante est Frishman", () => {
  const e = etapesCourses([{ ...course, chrono: { simple: { depart: "16:31", arrivee: "17:04" } } }]);
  egal([e[0].fait, e[1].fait], [true, false]);
});
test("Mes prochains arrêts : Ra'anana comprise", () => {
  const a = arretsDe(course);
  egal(a.length, 3);
  vrai(a.some((x) => x.lieu.label.includes("Bar Ilan") && x.sorte === "prendre"));
});
