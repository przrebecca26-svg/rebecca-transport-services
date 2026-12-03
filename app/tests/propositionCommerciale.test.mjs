// TESTS DU SIMULATEUR COMMERCIAL (3 dec. 2026) : cout sur la duree, message WhatsApp, PDF, proposition figee
import { test, egal, vrai, section } from "./outils.mjs";
import * as P from "../src/pricing/propositionCommerciale.js";
import { calculTarif } from "../src/pricing/pagesPro.js";

section("Simulateur commercial : proposition");
const GRILLE = { vitrine: { creation: 1000, mois: 100 } };
test("coût sur 12 mois : création + 12 mois (grille)", () => {
  const c = calculTarif({}, GRILLE, "vitrine", []);
  const d = P.coutSurDuree(c, 12);
  egal(d.total, 2200); egal(d.grille, 2200); egal(d.economie, 0); egal(d.moyenneParMois, 183);
});
test("coût : les mois offerts ne sont pas payés, création offerte, économie calculée", () => {
  const c = calculTarif({ moisOfferts: 2, creationOfferte: true }, GRILLE, "vitrine", []);
  const d = P.coutSurDuree(c, 12);
  egal(d.moisPayes, 10); egal(d.total, 1000); egal(d.economie, 1200);
});
test("coût : plus de mois offerts que la durée = 0 mois payé", () => {
  const c = calculTarif({ moisOfferts: 30 }, GRILLE, "vitrine", []);
  egal(P.coutSurDuree(c, 6).moisPayes, 0);
});
test("message WhatsApp : prix du calcul, création offerte écrite en clair, total sur la durée", () => {
  const c = calculTarif({ creationOfferte: true, moisOfferts: 1 }, GRILLE, "vitrine", []);
  const m = P.messageProposition({ prenom: "Lou", nomCommerce: "Ongles de Lou", formule: "Vitrine", c, mois: 12 }).replace(/[\u202f\u00a0]/g, " ");
  vrai(m.includes("Bonjour Lou")); vrai(m.includes("Création : offerte")); vrai(m.includes("100 ₪ par mois"));
  vrai(m.includes("Sur 12 mois : 1 100 ₪ au total")); vrai(m.includes("1 mois d'abonnement offert\n"));
});
test("proposition figée : reprend les totaux et la durée", () => {
  const c = calculTarif({}, GRILLE, "vitrine", []);
  const p = P.propositionDepuisCalcul({ c, formule: "vitrine", mois: 24, proId: "p1", nom: "X", quandMs: 5 });
  egal([p.totalCreation, p.totalMensuel, p.duree, p.totalDuree, p.statut, p.proId].join("|"), "1000|100|24|3400|envoyee|p1");
});
test("PDF : un vrai fichier PDF", () => {
  const c = calculTarif({}, GRILLE, "vitrine", []);
  const o = P.propositionPdf({ nomCommerce: "Ongles de Lou", formule: "Vitrine", c, mois: 12, date: "2026-12-03" });
  const debut = String.fromCharCode(...o.slice(0, 8));
  vrai(debut.startsWith("%PDF-1.4")); vrai(o.length > 1500);
});
