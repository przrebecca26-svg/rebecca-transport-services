// 4 déc. 2026 : contrat Digital des pros (échéancier, sans engagement, message)
import { section, test, egal, vrai } from "./outils.mjs";
import { contratDepuisTarif } from "../src/pricing/pagesPro.js";
import { contratProPdf, echeancierCreation, messageContrat, moisApres, texteContrat } from "../src/pricing/contratPro.js";
section("Contrat Digital des pros");
const g = { vitrine: { creation: 490, mois: 59 }, engagementMois: 6 };
test("création en 4 fois : 4 × 122,50 = 490, un mois d'écart", () => {
  const e = echeancierCreation(490, 4, "2026-12-07");
  egal(e.map((x) => x.montant), [122.5, 122.5, 122.5, 122.5]); egal(e.map((x) => x.date), ["2026-12-07", "2027-01-07", "2027-02-07", "2027-03-07"]);
});
test("fin de mois : 31 janv. + 1 mois = 28 févr.", () => egal(moisApres("2027-01-31", 1), "2027-02-28"));
test("contrat figé avec l'échéancier et le sans engagement", () => {
  const k = contratDepuisTarif({ versements: 4, premierVersement: "2026-12-07", sansEngagement: true, debutAbonnement: "2026-12-07" }, g, "vitrine", [], 1);
  egal(k.echeancier.length, 4); vrai(k.tarif.sansEngagement);
  const txt = JSON.stringify(texteContrat({ k, client: { nomCommercial: "Salon Lola" }, grille: g, formule: "Vitrine" }));
  vrai(txt.includes("s'engage pour 4 mois minimum, jusqu'au 07/03/2027 inclus") && txt.includes("arrêter à tout moment") && txt.includes("n'est plus affichée sur le site") && txt.includes("Mois 4 — le 07/03/2027 : 122,50 ₪ (création, versement 4/4) + 59 ₪ (abonnement) = 181,50 ₪") && txt.includes("à partir du 07/04/2027 : 59 ₪ par mois"), txt);
  vrai(!txt.includes("Engagement de 6 mois"));
  const m = messageContrat({ k, client: { prenom: "Lola" }, formule: "Vitrine", liensPaiement: { bit: "054-738-0193" } });
  vrai(m.includes("en 4 versements de 122,50 ₪") && m.includes("Bit : 054-738-0193"), m);
  vrai(contratProPdf({ k, client: { nomCommercial: "Salon Lola" }, grille: g, formule: "Vitrine", date: "2026-12-04" }).length > 1500);
});
test("création comptant : seul l'abonnement continue, résiliable à tout moment (4 déc. 13 h 55)", () => {
  const k = contratDepuisTarif({}, g, "vitrine", [], 1);
  const t = JSON.stringify(texteContrat({ k, grille: g, formule: "Vitrine" }));
  vrai(t.includes("payée en une fois") && t.includes("arrêter à tout moment") && !t.includes("Engagement de 6 mois"), t);
});
test("création offerte : engagement de la grille", () => {
  const k = contratDepuisTarif({ creationOfferte: true }, g, "vitrine", [], 1);
  vrai(JSON.stringify(texteContrat({ k, grille: g, formule: "Vitrine" })).includes("Engagement de 6 mois"));
});
