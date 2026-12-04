// 4 déc. 2026 : plan de paiement des pros (création en plusieurs fois + abonnement), rappels, contrat à signer
import { section, test, egal, vrai } from "./outils.mjs";
import { contratDepuisTarif, abonnementDepuisContrat } from "../src/pricing/pagesPro.js";
import { echeancesDuPlan, etatPlan, paiementsPourEcheance, messageRappel, echeancesARelancer, messageEcheances, finEngagement } from "../src/pricing/planPaiement.js";
import { lireAbonnement, etatAbonnement } from "../src/pricing/pros.js";
import { contratASigner, contratPdfDepuisSections, messageSignature } from "../src/pricing/contratPro.js";
import { encoderSignature } from "../src/pricing/contratResto.js";
section("Plan de paiement des pros");
const g = { vitrine: { creation: 490, mois: 59 }, engagementMois: 6 };
const k = contratDepuisTarif({ versements: 4, premierVersement: "2026-12-04", debutAbonnement: "2026-12-04" }, g, "vitrine", [], 1);
const ab = abonnementDepuisContrat(k, {});
test("Lola : 4 mois à 181,50 (122,50 + 59), puis 59", () => {
  const e = echeancesDuPlan(ab.plan, "2026-12-04");
  egal(e.slice(0, 5).map((x) => x.total), [181.5, 181.5, 181.5, 181.5, 59]);
  egal(e[0].date, "2026-12-04"); egal(e[3].cle, "2027-03");
  egal(finEngagement(ab.plan), "2027-03-04");
});
test("« ✓ Reçu » note abonnement et création à part ; le mois est réglé", () => {
  const e0 = etatPlan(ab.plan, [], "2026-12-04").lignes[0];
  egal(e0.statut, "bientot");
  const lignes = paiementsPourEcheance(e0, { date: "2026-12-04", moyen: "Bit", preuve: "abc123" });
  egal(lignes.map((x) => [x.objet, x.montant, x.echeance]), [["abonnement", 59, "2026-12"], ["creation", 122.5, "2026-12"]]);
  const a = lireAbonnement({ ...ab, paiements: lignes });
  vrai(!!a.plan); egal(a.paiements[0].echeance, "2026-12");
  const et = etatPlan(a.plan, a.paiements, "2026-12-10");
  egal(et.lignes[0].statut, "recu"); egal(et.creationRecue, 122.5); egal(et.creationReste, 367.5);
  egal(etatAbonnement(a, "2026-12-10").payes, 1);
});
test("en retard, puis relance du robot", () => {
  const et = etatPlan(ab.plan, [], "2026-12-06");
  egal(et.lignes[0].statut, "en_retard");
  const r = echeancesARelancer([{ id: "p1", nomCommercial: "Lola", abonnement: ab }], "2027-01-02");
  egal(r.map((x) => [x.date, x.montant, x.statut]), [["2026-12-04", 181.5, "en_retard"], ["2027-01-04", 181.5, "bientot"]]);
  vrai(messageEcheances(r).corps.includes("Lola : 181,5 ₪"));
  egal(echeancesARelancer([{ id: "p2", demo: true, abonnement: ab }], "2027-01-02"), []);
});
test("paiement noté avant (sans échéance) : compte pour son mois", () => {
  const a = lireAbonnement({ ...ab, paiements: [{ date: "2026-12-04", montant: 59, moyen: "Bit", objet: "abonnement" }, { date: "2026-12-04", montant: 122.5, moyen: "Bit", objet: "creation" }] });
  egal(etatPlan(a.plan, a.paiements, "2026-12-05").lignes[0].statut, "recu");
});
test("message de rappel avec le détail", () => {
  const e = etatPlan(ab.plan, [], "2027-01-02").lignes[1];
  const m = messageRappel({ prenom: "Lola Mabron", nomCommercial: "Lola Beauté", e, liensPaiement: { bit: "054" } });
  vrai(m.includes("Bonjour Lola") && m.includes("181,5 ₪") && m.includes("versement 2/4 de la création : 122,5 ₪") && m.includes("abonnement du mois : 59 ₪") && m.includes("Bit : 054"), m);
});
test("contrat à signer : sections figées, PDF signé", () => {
  const c = contratASigner({ k, client: { nomCommercial: "Lola Beauté", prenom: "Lola" }, grille: g, formule: "Vitrine", proId: "p1", date: "2026-12-04" });
  egal(c.statut, "a_signer"); vrai(JSON.parse(c.sections).length >= 5);
  const sig = encoderSignature([[[10, 10], [100, 80], [200, 40], [300, 120], [400, 60], [500, 150], [600, 90], [700, 200], [800, 100], [900, 250], [950, 80], [960, 300], [970, 90], [980, 310], [990, 100], [995, 320]]]);
  vrai(contratPdfDepuisSections({ ...c, sections: JSON.parse(c.sections), signataire: "Lola", signature: sig, signeLe: "2026-12-04T12:00:00Z" }).length > 1500);
  vrai(messageSignature({ client: { prenom: "Lola" }, code: "ABC" }).includes("https://rebeccaservices.com/#/signer/ABC"));
});
section("Galerie triée par type (4 déc. 2026)");
import { groupesGalerie, normaliserPage } from "../src/pricing/pagesPro.js";
test("groupes dans l'ordre fixe, type inconnu = réalisation", () => {
  const g = groupesGalerie([{ photo: "a", type: "pub" }, { photo: "b" }, { photo: "c", type: "avantapres" }, { photo: "d", type: "zzz" }, { photo: "e", type: "promo" }]);
  egal(g.map((x) => [x.v, x.items.map((y) => y.i)]), [["prestation", [1, 3]], ["avantapres", [2]], ["promo", [4]], ["pub", [0]]]);
  vrai(g.find((x) => x.v === "promo").affiche);
});
test("le type des photos est gardé à l'enregistrement", () => {
  const ph = "ph" + "a".repeat(20);
  const p = normaliserPage({ galerie: [{ photo: ph, legende: "Après", type: "avantapres" }, { photo: ph + "b", type: "<x>" }] });
  egal((p.galerie || []).map((x) => x.type), p.galerie.length ? ["avantapres", "prestation"].slice(0, p.galerie.length) : []);
});
