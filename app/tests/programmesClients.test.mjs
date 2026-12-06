// 6 déc. 2026 : parrainage des particuliers, fidélité des restaurants, 10e course offerte (coursier seulement)
import { section, test, egal, vrai } from "./outils.mjs";
import { etatParrainage, champsReductionFilleul, prestationsDe, ajouterMois, lireProgrammes, niveauPour, livraisonsDuMois, moisPrecedent, fideliteValidee, prixAvecFidelite, PROGRAMMES_DEFAUT } from "../src/pricing/programmesClients.js";
import { prixCommandeResto, restoDepuisFiche } from "../src/pricing/restos.js";
import { rangFidelite } from "../src/pricing/fidelite.js";
section("Parrainage des particuliers et fidélité des restaurants");
const R = lireProgrammes({});
const dem = (i, extra = {}) => ({ id: "f" + i, service: "livraison", statut: "terminee", telephone: "054-222-3333", date: `2026-11-${String(i).padStart(2, "0")}`, heure: "10:00", prixFinal: 50, details: { parrain: "uidMarraine" }, ...extra });
test("réglages par défaut = chiffres validés", () => {
  egal(R.parrainage.filleul, 10); egal(R.parrainage.minimumFilleul, 40); egal(R.parrainage.parrain, 30);
  egal(R.parrainage.prestations, 5); egal(R.parrainage.montant, 200); egal(R.parrainage.plafondMois, 5); egal(R.parrainage.validiteMois, 6);
  egal(R.fidelite.niveaux.map((n) => [n.id, n.min, n.remise]), [["partner", 1, 0], ["silver", 10, 5], ["gold", 25, 8], ["vip", 50, 10]]);
  egal(lireProgrammes({ parrainage: { parrain: "abc" } }).parrainage.parrain, 30);
});
test("réduction de la filleule : 1re prestation d'au moins 40 ₪, une seule fois", () => {
  const d = dem(1, { statut: "acceptee", prixFinal: 60 });
  egal(etatParrainage({ d, demandes: [d], reglages: R, aujourdhui: "2026-12-06" }).reduction.possible, true);
  egal(etatParrainage({ d: { ...d, prixFinal: 35 }, demandes: [d], reglages: R, aujourdhui: "2026-12-06" }).reduction.possible, false);
  const deja = dem(2, { reductionFilleul: 10 });
  egal(etatParrainage({ d, demandes: [d, deja], reglages: R, aujourdhui: "2026-12-06" }).reduction.possible, false);
  egal(champsReductionFilleul({ ajustement: 0 }, 10), { ajustement: -10, reductionFilleul: 10 });
});
test("crédit de la marraine : 5 prestations et 200 ₪, plafond par mois, validité 6 mois", () => {
  const quatre = [1, 2, 3, 4].map((i) => dem(i));
  egal(etatParrainage({ d: quatre[3], demandes: quatre, reglages: R, aujourdhui: "2026-12-06" }).recompense.prete, false);
  const cinq = [...quatre, dem(5)];
  const e = etatParrainage({ d: cinq[4], demandes: cinq, reglages: R, aujourdhui: "2026-12-06" });
  egal(e.prestations, { nombre: 5, montant: 250 }); egal(e.recompense.prete, true); egal(e.recompense.expireLe, "2027-06-06");
  const bas = [1, 2, 3, 4, 5].map((i) => dem(i, { prixFinal: 30 }));
  egal(etatParrainage({ d: bas[4], demandes: bas, reglages: R, aujourdhui: "2026-12-06" }).recompense.prete, false); // 150 ₪ < 200
  const autres = [11, 12, 13, 14, 15].map((i) => ({ id: "o" + i, telephone: "05" + i, details: { parrain: "uidMarraine" }, parrainageOffertLe: "2026-12-02", statut: "terminee" }));
  const p = etatParrainage({ d: cinq[4], demandes: [...cinq, ...autres], reglages: R, aujourdhui: "2026-12-06" });
  egal(p.recompense.prete, false); egal(p.recompense.plafondAtteint, true);
  const donnee = [...quatre, dem(5, { parrainageOffertLe: "2026-12-01" })];
  egal(etatParrainage({ d: donnee[0], demandes: donnee, reglages: R, aujourdhui: "2026-12-06" }).recompense.donneeLe, "2026-12-01");
});
test("pas d'auto-parrainage (même compte ou même téléphone)", () => {
  const d = dem(1, { uid: "uidMarraine" });
  egal(etatParrainage({ d, demandes: [d], reglages: R, aujourdhui: "2026-12-06" }).auto, true);
  egal(etatParrainage({ d: dem(1), demandes: [], marraine: { telephone: "+972 54 222 3333" }, reglages: R, aujourdhui: "2026-12-06" }).auto, true);
  egal(etatParrainage({ d: dem(1), demandes: [], marraine: { telephone: "0549998888" }, reglages: R, aujourdhui: "2026-12-06" }).auto, false);
});
test("livraisons des restaurants exclues du parrainage ; dates", () => {
  egal(prestationsDe(dem(1), [dem(1), dem(2, { details: { commandeResto: { cle: "x" } } })]).nombre, 1);
  egal(ajouterMois("2026-08-31", 6), "2027-02-28"); egal(moisPrecedent("2026-01-15"), "2025-12");
});
test("fidélité des restaurants : niveaux, livraisons du mois, prix le plus favorable", () => {
  egal(niveauPour(0, R), null); egal(niveauPour(9, R).id, "partner"); egal(niveauPour(10, R).id, "silver"); egal(niveauPour(30, R).id, "gold"); egal(niveauPour(60, R).id, "vip");
  const liv = (j, cle = "K", statut = "terminee") => ({ date: j, statut, details: { commandeResto: { cle } } });
  egal(livraisonsDuMois([liv("2026-11-03"), liv("2026-11-20"), liv("2026-12-01"), liv("2026-11-05", "Z"), liv("2026-11-06", "K", "annulee")], "K", "2026-11"), 2);
  egal(fideliteValidee(niveauPour(30, R), "2026-12"), { mois: "2026-12", niveau: "gold", remise: 8, prioritaire: true });
  const resto = { fidelite: { mois: "2026-12", niveau: "silver", remise: 5 } };
  egal(prixAvecFidelite(40, 40, resto, "2026-12-10"), 38);
  egal(prixAvecFidelite(40, 40, resto, "2027-01-02"), 40); // autre mois : rien
  egal(prixAvecFidelite(20, 30, resto, "2026-12-10"), 20); // palier volume plus favorable : gardé
});
test("prix d'une commande de restaurant avec la fidélité du mois", () => {
  const resto = { formule: "A", tarifs: { jusqua3: 30, de3a6: 40, enPlus: 15, tresLourd: 5 } };
  const sans = prixCommandeResto(resto, "2026-12-10", "12:00", 2);
  const avec = prixCommandeResto({ ...resto, fidelite: { mois: "2026-12", niveau: "vip", remise: 10 } }, "2026-12-10", "12:00", 2);
  vrai(sans > 0, String(sans)); egal(avec, Math.round(sans * 0.9 * 100) / 100);
  const f = { id: "r1", nom: "Resto", telephone: "0541112222", contratPro: { formule: "A", jusqua3: 30, de3a6: 40, fidelite: { mois: "2026-12", niveau: "gold", remise: 8, prioritaire: true } } };
  egal(restoDepuisFiche(f).fidelite, { mois: "2026-12", niveau: "gold", remise: 8, prioritaire: true });
  egal(restoDepuisFiche({ ...f, contratPro: { formule: "A" } }).fidelite, undefined);
});
test("10e course offerte : coursier seulement, plus le transport de personnes", () => {
  const t = (i, service) => ({ id: "t" + i, service, statut: "terminee", telephone: "050-123-4567", date: `2026-10-${String(i).padStart(2, "0")}`, heure: "10:00" });
  egal(rangFidelite(t(5, "transport"), [t(1, "transport")]), null);
  egal(rangFidelite(t(5, "aeroport"), []), null);
  egal(rangFidelite(t(5, "courses"), [t(1, "livraison")]), 2);
  vrai(PROGRAMMES_DEFAUT.parrainage.actif);
});
