// TESTS DE « MES SUPPORTS COMMERCIAUX » (3 dec. 2026) : grilles tirees des vrais tarifs, documents
import { test, egal, vrai, section } from "./outils.mjs";
import * as S from "../src/pricing/supportsCommerciaux.js";
import { TARIFS } from "../src/pricing/config.js?supports"; // copie propre : d autres tests modifient TARIFS en memoire
import { CATALOGUE_DEPART } from "../src/pricing/catalogue.js";
import { tarifsStandard } from "../src/pricing/contratResto.js?supports";

section("Supports commerciaux");
const lignes = (g) => g.sections.flatMap((s) => s.lignes.map((l) => `${l.libelle} = ${l.valeur}`.replace(/[  ]/g, " ")));
test("grille coursier et transport = moteur de prix du site", () => {
  const l = lignes(S.grilleCoursierTransport(TARIFS));
  vrai(l.includes("Jusqu'à 2 km = 30 ₪")); vrai(l.includes("Hadera = 110 ₪ · aller-retour 100 ₪ par trajet"));
  vrai(l.includes("Mise à disposition = 90 ₪ de l'heure, 1 h minimum")); vrai(l.includes("Attente = 60 ₪ de l'heure"));
  vrai(l.includes("Nuit 22:00–24:00 = +10 %"));
});
test("la grille suit un prix changé dans les réglages (pas de copie à la main)", () => {
  const t = JSON.parse(JSON.stringify(TARIFS));
  t.transport.paliers[0].prix = 33;
  vrai(lignes(S.grilleCoursierTransport(t)).includes("Jusqu'à 2 km = 33 ₪"));
});
test("aucun coût interne dans la grille transport", () => {
  const tout = lignes(S.grilleCoursierTransport(TARIFS)).join(" ") + JSON.stringify(S.grilleCoursierTransport(TARIFS).sections.map((s) => s.notes));
  vrai(!/1,3|1\.3|carburant|rentab|ami|famille/i.test(tout));
});
test("grille restaurants : A 30/40/50/60, B 25/35/45/55, commande en plus 15 ₪, menu 29/39 ₪", () => {
  const l = lignes(S.grilleRestaurants(tarifsStandard({}), TARIFS));
  ["Jusqu'à 3 km = 30 ₪", "De 9 à 12 km = 60 ₪", "Jusqu'à 3 km = 25 ₪", "De 9 à 12 km = 55 ₪", "Commande en plus dans la même tournée = 15 ₪", "Abonnement = 39 ₪ / mois"].forEach((x) => vrai(l.includes(x), x));
});
test("grille des pros : référencement gratuit, Vitrine 490 + 59", () => {
  const g = { vitrine: { creation: 490, mois: 59 }, business: { creation: 990, mois: 99 }, packPro: { creation: 890, mois: 59 }, modules: [{ nom: "Agenda", creation: 390, mois: 29 }], engagementMois: 6 };
  const l = lignes(S.grillePros(g));
  vrai(l.includes("Référencement dans l'annuaire = gratuit")); vrai(l.includes("Vitrine = 490 ₪ de création + 59 ₪ / mois"));
});
test("catalogue : la base publiée fait foi, jamais un prix privé, ajustement appliqué", () => {
  const base = [{ activite: "nails", nom: "VSP", categorie: "Mains", prix: 100, typePrix: "fixe", publiee: true }, { activite: "nails", nom: "Secret", prix: 50, typePrix: "prive", publiee: true }, { activite: "nails", nom: "Brouillon", prix: 10, typePrix: "fixe", publiee: false }];
  const p = S.prestationsAffichees("nails", base, CATALOGUE_DEPART);
  egal(p.map((x) => x.nom).join(), "VSP");
  const l = lignes(S.grilleCatalogue("nails", "Nails Prestige", p, -10));
  vrai(l[0].startsWith("VSP") && l[0].endsWith("90 ₪"));
  vrai(S.prestationsAffichees("regenx", [], CATALOGUE_DEPART).every((x) => x.typePrix !== "prive"));
  vrai(S.prestationsAffichees("nails", [], CATALOGUE_DEPART).length > 5);
});
test("PDF d'une grille : vrai PDF, plusieurs pages si besoin", () => {
  const o = S.grillePdf(S.grilleCoursierTransport(TARIFS), "2026-12-03");
  vrai(String.fromCharCode(...o.slice(0, 8)).startsWith("%PDF-1.4"));
  const pages = (String.fromCharCode(...o).match(/\/Type \/Page /g) || []).length;
  vrai(pages >= 2, `pages ${pages}`);
});
test("documents : fichier refusé si trop lourd ou mauvais type", () => {
  vrai(S.erreurFichier({ type: "application/zip", size: 10 }));
  vrai(S.erreurFichier({ type: "application/pdf", size: 800000 }));
  egal(S.erreurFichier({ type: "image/jpeg", size: 300000 }), "");
});
test("documents : lecture tolérante, filtres, tri par version, regroupement par activité", () => {
  const l = [S.normaliserSupport({ id: "1", nom: "A", activite: "nails", version: "2026-12-01" }), S.normaliserSupport({ id: "2", nom: "B", activite: "nails", version: "2026-12-03", niveau: "confidentiel" }), S.normaliserSupport({ id: "3", activite: "pirate", niveau: "x" })];
  egal(l[2].activite, "general"); egal(l[2].niveau, "commercial");
  egal(S.filtrerSupports(l, { activite: "nails" }).map((d) => d.id).join(), "2,1");
  egal(S.filtrerSupports(l, { niveau: "confidentiel" }).length, 1);
  egal(S.parActivite(l).map((x) => x.activite.v).join(), "general,nails");
});
test("base64 aller-retour", () => {
  const o = new Uint8Array([0, 1, 2, 250, 255, 37, 80]);
  egal(Array.from(S.depuisBase64(S.enBase64(o))).join(), Array.from(o).join());
});
test("version texte : mêmes lignes que le PDF, conditions de réservation (acompte, horaires)", () => {
  const p = S.prestationsAffichees("nails", [], CATALOGUE_DEPART);
  const g = S.grilleCatalogue("nails", "Nails Prestige", p, 0, { jours: [0, 1, 2, 3, 4], debut: "09:00", fin: "18:00", acomptePourcent: 20, acompteMin: 10, delaiAcompteHeures: 48 });
  const t = S.grilleTexte(g, "2026-12-03");
  vrai(t.startsWith("REBECCA SERVICES — NAILS PRESTIGE")); vrai(t.includes("tarifs en vigueur au 03/12/2026"));
  vrai(t.includes("- Acompte à la réservation : 20 %, 10 ₪ minimum")); vrai(t.includes("- Horaires : 09:00 – 18:00"));
  vrai(t.includes("Semi-permanent (VSP)")); vrai(!/[\u202f\u00a0]/.test(t));
});
