// TESTS ENCAISSEMENTS DES PROS DANS LE TABLEAU DE BORD ET LE CALENDRIER (4 déc. 2026, 16 h 59)
import { test, egal, vrai, section } from "./outils.mjs";
import { echeancesPros, paiementsParJour, paiementsPros, paiementsProsPeriode, totalPaiements, tuileAvecPros } from "../src/pricing/encaissementsPros.js";

section("Encaissements des pros (Digital)");
const plan = { creation: [{ date: "2026-12-04", montant: 122.5 }, { date: "2027-01-04", montant: 122.5 }, { date: "2027-02-04", montant: 122.5 }, { date: "2027-03-04", montant: 122.5 }], mensuel: 59, debut: "2026-12-04" };
const lola = { id: "p1", nomCommercial: "Beauty Lashes by Lola", abonnement: { actif: true, mensuel: 59, debut: "2026-12-04", plan, paiements: [
  { date: "2026-12-04", montant: 59, moyen: "Bit", objet: "abonnement", echeance: "2026-12" },
  { date: "2026-12-04", montant: 122.5, moyen: "Bit", objet: "creation", echeance: "2026-12" },
] } };
const demo = { id: "p2", nomCommercial: "Démo", demo: true, abonnement: { paiements: [{ date: "2026-12-04", montant: 500, objet: "abonnement" }] } };
const jour = { debut: "2026-12-04", fin: "2026-12-04" };

test("le paiement de Lola compte, la démonstration non", () => {
  egal(paiementsPros([lola, demo]).length, 2);
  egal(totalPaiements(paiementsProsPeriode([lola, demo], jour)), 181.5);
  egal(paiementsProsPeriode([lola], { debut: "2026-12-05", fin: "2026-12-31" }).length, 0);
});
test("un seul encaissement par pro et par jour dans le Calendrier", () => {
  const j = paiementsParJour([lola])["2026-12-04"];
  egal(j.length, 1);
  egal(j[0].montant, 181.5);
  egal(j[0].creation, 122.5);
  egal(j[0].abonnement, 59);
  egal(j[0].moyens, ["Bit"]);
});
test("échéances à encaisser : décembre reçu, janvier en attente", () => {
  const e = echeancesPros([lola], "2026-12-04");
  egal(e["2026-12-04"], undefined);
  egal(e["2027-01-04"][0].reste, 181.5);
  egal(e["2027-01-04"][0].statut, "a_venir");
});
test("tuile Digital : 181,5 ₪ et 1 paiement pro", () => {
  const t = tuileAvecPros({ id: "digital", chiffres: { caRealise: 0, prestationsTerminees: 0 } }, paiementsProsPeriode([lola], jour));
  vrai(t.texte.includes("181,50") && t.texte.includes("1 paiement pro"));
  egal(tuileAvecPros({ id: "nails", chiffres: { caRealise: 0, prestationsTerminees: 0 } }, paiementsProsPeriode([lola], jour)).texte, undefined);
});

import { echeancesARegler } from "../src/pricing/encaissementsPros.js";
test("Reste à encaisser : échéance de janvier comptée seulement une fois arrivée", () => {
  egal(echeancesARegler([lola], { debut: "2026-12-01", fin: "2026-12-31" }, "2026-12-05").length, 0);
  const l = echeancesARegler([lola], { debut: "2027-01-01", fin: "2027-01-31" }, "2027-01-06");
  egal([l.length, l[0].reste, l[0].statut], [1, 181.5, "en_retard"]);
  egal(echeancesARegler([lola], { debut: "2027-01-01", fin: "2027-01-31" }, "2027-01-03").length, 0);
});
