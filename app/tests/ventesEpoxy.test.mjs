// TESTS : ventes de la Boutique Epoxy dans les Finances (4 déc. 2026, point 13)
import { test, egal } from "./outils.mjs";
import { ventesEpoxy, montantCommande } from "../src/pricing/ventesEpoxy.js";
import { syntheseAnnee, encaisseAnnee } from "../src/pricing/financesAnnee.js";
import { monMois } from "../src/pricing/monMois.js";
import { syntheseMembre, ADMIN_ID } from "../src/pricing/equipe.js";

const commandes = [
  { id: "c1", statut: "terminée", livreeLe: "2026-12-03", produit: "Cendrier", varianteNom: "Moyen", quantite: 2, prixUnitaire: 125 },
  { id: "c2", statut: "terminée", livreeLe: "2026-11-20", produit: "Vase", quantite: 1, prixUnitaire: null, surDevis: true },
  { id: "c3", statut: "en attente", produit: "Boîte", quantite: 1, prixUnitaire: 75 },
  { id: "c4", statut: "terminée", livreeLe: "2026-12-04", produit: "Plateau", quantite: 1, prixUnitaire: 450, prixFinal: 400 },
  { id: "c5", statut: "annulée", livreeLe: "2026-12-04", produit: "Lampe", quantite: 1, prixUnitaire: 450 },
];
test("montant d'une commande : prix final, sinon prix × quantité, sinon 0", () => {
  egal([montantCommande(commandes[0]), montantCommande(commandes[1]), montantCommande(commandes[3])], [250, 0, 400]);
});
test("ventes Epoxy : seulement les commandes livrées (terminées), avec leur date de livraison", () => {
  const v = ventesEpoxy(commandes);
  egal(v.map((x) => [x.id, x.date, x.montant, x.sansPrix]), [["c1", "2026-12-03", 250, false], ["c2", "2026-11-20", 0, true], ["c4", "2026-12-04", 400, false]]);
});
test("année : les ventes Epoxy entrent dans le chiffre d'affaires, le bénéfice et le cumul du plafond", () => {
  const demandes = [{ id: "d1", statut: "terminee", date: "2026-12-01", service: "livraison", prixFinal: 30 }];
  const s = syntheseAnnee({ annee: 2026, demandes, commandes, depenses: [{ date: "2026-12-02", montant: 50 }] });
  egal([s.totaux.epoxy, s.totaux.commandesEpoxy, s.totaux.epoxySansPrix, s.totaux.caActivites, s.totaux.benefice, s.cumulPlafond], [650, 3, 1, 680, 630, 680]);
  egal(s.mois[11].epoxy, 650);
  egal(syntheseAnnee({ annee: 2026, demandes }).totaux.caActivites, 30); // sans commandes : comme avant
});
test("encaissé : une commande Epoxy livrée est comptée encaissée le jour de la livraison", () => {
  egal(encaisseAnnee({ annee: 2026, commandes }).totaux.encaisse, 650);
});
test("Mon mois : ventes Epoxy du mois dans « Epoxy, Digital et autres »", () => {
  const r = monMois("2026-12", { commandes });
  egal([r.gagne.autre, r.totalGagne, r.ventesEpoxy.length], [650, 650, 2]);
});
test("équipe : les ventes Epoxy restent chez Rebecca, jamais chez un coéquipier", () => {
  egal(syntheseMembre(ADMIN_ID, { annee: 2026, commandes }).totaux.epoxy, 650);
  egal(syntheseMembre("jeremy", { annee: 2026, commandes }).totaux.epoxy, 0);
});

import { csvEpoxy, csvComptable } from "../src/pricing/statistiques.js";
test("exports : fichier Epoxy et bloc Epoxy dans « Tout pour le comptable » (seulement s'il y a des ventes)", () => {
  const p = { debut: "2026-12-01", fin: "2026-12-31" };
  const csv = csvEpoxy(p, { commandes });
  egal(csv.split("\r\n").length, 3); // en-tête + 2 ventes de décembre
  egal(/Cendrier \(Moyen\) × 2;250/.test(csv), true);
  egal(csvComptable(p, { commandes }).includes("BOUTIQUE EPOXY"), true);
  egal(csvComptable(p, {}).includes("BOUTIQUE EPOXY"), false);
  egal(csvComptable({ debut: "2026-10-01", fin: "2026-10-31" }, { commandes }).includes("BOUTIQUE EPOXY"), false);
  egal(csvEpoxy(p, { commandes, personne: "jeremy" }).split("\r\n").length, 1);
});

import { lireSauvegarde, fichesDisparues, ficheAEcrire, COLLECTIONS_SAUVEGARDE, HORS_SAUVEGARDE } from "../src/pricing/sauvegarde.js";
test("sauvegarde : les nouvelles collections sont couvertes, les fichiers lourds non", () => {
  for (const c of ["contratsRestos", "assistance", "prospects", "prosComptes", "pagesProEdition", "codesCadeaux", "commandes", "admin"]) egal(COLLECTIONS_SAUVEGARDE.includes(c), true, c);
  for (const c of HORS_SAUVEGARDE) egal(COLLECTIONS_SAUVEGARDE.includes(c), false, c);
});
test("récupération : lit les deux formats, ne propose que les fiches disparues, dates redevenues horodatages", () => {
  const hebdo = lireSauvegarde(JSON.stringify({ type: "sauvegarde-complete-rebecca-services", date: "2026-11-29", donnees: { demandes: [{ id: "d1" }, { id: "d2", creeLe: "2026-11-20T08:00:00.000Z" }], "admin/tournee": { a: 1 }, "assistance/messages": [{ id: "m1" }] } }));
  egal([Object.keys(hebdo.collections), hebdo.date], [["demandes"], "2026-11-29"]);
  const manuel = lireSauvegarde(JSON.stringify({ exporteLe: "2026-12-01T10:00:00Z", demandes: [{ id: "d1" }], mouvements: [], depenses: [], autres: { clients: [{ id: "c1" }] } }));
  egal(Object.keys(manuel.collections), ["demandes", "clients"]);
  egal(lireSauvegarde("n'importe quoi").erreur.length > 0, true);
  const d = fichesDisparues(hebdo.collections, { demandes: new Set(["d1"]) });
  egal(d.demandes.map((x) => x.id), ["d2"]);
  egal(ficheAEcrire(d.demandes[0], (s) => "TS:" + s), { creeLe: "TS:2026-11-20T08:00:00.000Z" });
});
