// TESTS ADRESSES EN ROUTE DANS LA JOURNÉE (5 déc. 2026, 16 h 36 : Ra'anana oubliée)
import { test, egal, vrai, section } from "./outils.mjs";
import { etapesCourses, parcoursCourse } from "../src/pricing/traficMatin.js";
import { detailsCourse } from "../src/pricing/ajoutManuel.js";

section("Adresses en route (Prochaine, trafic, Waze)");
const frishman = { label: "Frishman St 9, Tel Aviv", lat: 32.0808, lon: 34.7695 };
const barIlan = { label: "35 Bar Ilan, Ra'anana", lat: 32.1848, lon: 34.8713 };
const course = { id: "c1", service: "aeroport", statut: "acceptee", date: "2026-12-05", heure: "17:20", nom: "Ichay", details: { adresse: frishman, direction: "vers", nbEtapes: "1", etape1: barIlan, etapeNom1: "sa fille" } };

test("Ra'anana avant Frishman, puis l'aéroport ; 17 h 20 = Ra'anana (1re adresse)", () => {
  const e = etapesCourses([course]);
  egal(e.length, 3);
  vrai(e[0].adresse.label.includes("Bar Ilan"));
  vrai(e[0].texte.includes("sa fille"));
  egal(e[0].min, 17 * 60 + 20);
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
test("pas de faux retard : Ra'anana à 17 h 20, on y arrive à 17 h 10", () => {
  const e = etapesCourses([course]);
  egal(bilanArrivee(e[0], 5, 17 * 60 + 5).retard, 0);
  vrai(!e[0].souple);
});
test("Récupérée à Ra'anana : la suivante est Frishman", () => {
  const e = etapesCourses([{ ...course, chrono: { simple: { depart: "16:31", arrivee: "17:04", prise: "17:10" } } }]);
  egal([e[0].fait, e[1].fait], [true, false]);
});
test("Mes prochains arrêts : Ra'anana comprise", () => {
  const a = arretsDe(course);
  egal(a.length, 3);
  vrai(a.some((x) => x.lieu.label.includes("Bar Ilan") && x.sorte === "prendre"));
});

import { horaires, indexAncre } from "../src/pricing/itineraire.js";
test("heure connue pour Frishman (2e adresse) : Ra'anana et le départ se calculent avant", () => {
  const d = { ...course, details: { ...course.details, heurePour: "adresse" } };
  const e = etapesCourses([d]);
  egal(e[1].min, 17 * 60 + 20);
  vrai(e[0].min < e[1].min && e[0].adresse.label.includes("Bar Ilan"));
  const tr = [{ de: { label: "Netanya" }, a: { label: barIlan.label }, minutes: 20, vide: true }, { de: { label: barIlan.label }, a: { label: frishman.label }, minutes: 26 }, { de: { label: frishman.label }, a: { label: "Aéroport" }, minutes: 32 }];
  egal(indexAncre(tr, d.details), 1);
  const h = horaires(tr, { heureDebut: "17:20", ancre: 1 });
  egal([h.depart, h.premierePrise, h.passages[2].heure], ["16:29", "16:49", "17:20"]);
});
test("ajout à la main : vol et heure pour", () => {
  const det = detailsCourse({ service: "aeroport", direction: "vers", adresses: { adresse: frishman }, etapes: [{ adresse: barIlan }], heurePour: "etape1", numeroVol: "iz1845", heureVol: "20:10", volInterieur: true });
  egal([det.heurePour, det.numeroVol, det.heureVol, det.volInterieur], ["etape1", "IZ1845", "20:10", true]);
});

import { prevenirA } from "../src/pricing/traficMatin.js";
import { lienSms } from "../src/pricing/navigation.js";
test("je suis arrivée chez la fille : message au client s'il n'y a pas son numéro", () => {
  const d = { ...course, telephone: "054-5055673" };
  const e = etapesCourses([d]);
  egal(e[0].prevenir.tel, "054-5055673");
  vrai(e[0].prevenir.message.includes("en bas de chez sa fille") && e[0].prevenir.message.includes("prévenir"));
  egal(e[2].prevenir, null);
  const d2 = { ...d, details: { ...d.details, etapeTel1: "0521234567" } };
  egal(prevenirA(d2, { adresse: barIlan, role: "prise" }).tel, "0521234567");
  egal(lienSms("054-5055673", "Bonjour").startsWith("sms:+972545055673?&body="), true);
});
