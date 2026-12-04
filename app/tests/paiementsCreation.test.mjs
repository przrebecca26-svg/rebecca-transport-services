// 4 déc. 2026 : versements de la création du site notés à part de l'abonnement
import { test, egal, section } from "./outils.mjs";
import { etatAbonnement, repartirPaiement, encaisseCreation, lireAbonnement } from "../src/pricing/pros.js";

section("Versements de la création du site");
test("un paiement « les deux » est séparé en abonnement + création", () => {
  const l = repartirPaiement({ date: "2026-12-04", montant: 181.5, moyen: "Bit", objet: "les-deux" }, 59);
  egal(l.map((x) => [x.objet, x.montant]), [["abonnement", 59], ["creation", 122.5]]);
});
test("la création ne compte pas comme des mois d'abonnement", () => {
  const a = { actif: true, mensuel: 59, debut: "2026-12-04", paiements: repartirPaiement({ date: "2026-12-04", montant: 181.5, moyen: "Bit", objet: "les-deux" }, 59) };
  const e = etatAbonnement(a, "2026-12-10");
  egal(e.payes, 1); egal(e.encaisse, 59); egal(e.retard, 0);
  egal(encaisseCreation(a), 122.5);
});
test("anciens paiements sans objet = abonnement ; montant trop petit pour « les deux » = abonnement", () => {
  egal(lireAbonnement({ paiements: [{ date: "2026-11-01", montant: 59 }] }).paiements[0].objet, "abonnement");
  egal(repartirPaiement({ date: "2026-12-04", montant: 50, moyen: "Bit", objet: "les-deux" }, 59).map((x) => x.objet), ["abonnement"]);
  egal(repartirPaiement({ date: "2026-12-04", montant: 0, objet: "creation" }, 59), []);
});
test("la référence de la photo de preuve est gardée (facultative)", () => {
  const ab = lireAbonnement({ paiements: [{ date: "2026-12-04", montant: 59, preuve: "mabc123" }, { date: "2026-12-04", montant: 59, preuve: "<script>" }] });
  egal(ab.paiements[0].preuve, "mabc123"); egal("preuve" in ab.paiements[1], false);
});
section("TikTok dans le dossier pro (4 déc. 2026)");
import { normaliserDossier, fichePublique } from "../src/pricing/pros.js";
import { pageVide } from "../src/pricing/pagesPro.js";
const CATS = [{ id: "beaute", nom: "Beauté", visible: true }];
test("TikTok gardé, lien public propre, repris dans la page", () => {
  const d = normaliserDossier({ id: "p1", nomCommercial: "Lola", tiktok: "@lola.beaute", statut: "accepte", actif: true, categorie: "beaute" });
  egal(d.tiktok, "@lola.beaute");
  egal(fichePublique(d, CATS, "2026-12-04").tiktok, "https://www.tiktok.com/@lola.beaute");
  egal(fichePublique({ ...d, tiktok: "https://www.tiktok.com/@lola.beaute" }, CATS, "2026-12-04").tiktok, "https://www.tiktok.com/@lola.beaute");
  egal(pageVide(d).tiktok, "@lola.beaute");
});
