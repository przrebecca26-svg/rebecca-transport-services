// Longue distance côté cliente (3 déc. 2026) : toujours un montant calculé, 3 formules, Eilat Économique en attente
import { test, egal, vrai } from "./outils.mjs";
import { formulesLongueDistance, estimationEilat, plancherEconomique, etudierPrix, rentabiliteEconomique } from "../src/pricing/etudePrix.js";
import { TARIFS } from "../src/pricing/config.js";
import { TARIFS_EDITABLES, TARIFS_DEPART } from "../src/pricing/catalogue.js";
import { calculer } from "../src/pricing/engine.js";

const prix = (km, min) => formulesLongueDistance(km, min).map((f) => f.prix);
test("repères validés : Ashdod, Haïfa, Jérusalem, Beer Sheva, Eilat", () => {
  egal(prix(68.6, 55).join("/"), "300/220/65");
  egal(prix(63, 50).join("/"), "275/205/65");
  egal(prix(92, 75).join("/"), "400/295/85");
  egal(prix(150, 105).join("/"), "610/450/90");
});
test("Eilat (3 déc., 17 h 48) : calcul à part, 2 formules en estimation indicative (fourchette), jamais un prix ferme", () => {
  const e = formulesLongueDistance(360, 240);
  egal(e.map((f) => f.id).join("/"), "express/economique");
  egal(e.map((f) => `${f.prix}-${f.prixMax}`).join("/"), "1430-1580/190-210");
  vrai(e.every((f) => f.indicatif && /Eilat/.test(f.nom)));
  const d = { service: "livraison", date: "2026-12-08", heure: "10:00", aller: { km: 360, minutes: 240 } };
  const a = calculer({ ...d, formuleLD: "economique" });
  vrai(a.ok && a.devis && a.total == null && a.details.eilat);
  egal(a.details.estimationIndicative, { min: 190, max: 210 });
  vrai(/devis définitif/.test(a.aConfirmer[0]) && /190 à 210 ₪ par envoi/.test(a.aConfirmer[0]));
  const b = calculer({ ...d, formuleLD: "express" });
  vrai(b.devis && b.details.estimationIndicative.min === 1430);
});
test("Eilat : distance, aller-retour à vide, carburant et usure, temps, pause, frais, regroupement", () => {
  const e = estimationEilat({ km: 360, minutes: 240 });
  egal([e.dediee.kmTotal, e.dediee.minTotal, e.dediee.cout, e.dediee.minimum], [720, 490, 936, 1265]);
  egal([e.economique.coutTournee, e.economique.seuilMinimum, e.economique.seuilObjectif], [936, 7, 8]);
  vrai(e.economique.simulation[0].gain < 0 && e.economique.simulation[2].couleur === "vert");
  const t = structuredClone(TARIFS); t.eilat.pauseMinutes = 60; t.eilat.fraisSupplementaires = 100; t.eilat.envoisTournee = 10;
  const f = estimationEilat({ km: 360, minutes: 240 }, t);
  egal([f.dediee.cout, f.dediee.minTotal, f.dediee.prix], [1036, 550, 1590]);
  egal(f.economique.envois, 10);
  vrai(f.economique.parEnvoi < e.economique.parEnvoi); // plus d'envois regroupés = moins cher par envoi
  egal(formulesLongueDistance(299, 200).length, 3); // en dessous du seuil : grille longue distance normale
});
test("Économique : minimum 90 ₪ au-delà de 120 km, réglable, et jamais à la place d'un calcul plus élevé", () => {
  egal([plancherEconomique(150), plancherEconomique(121), plancherEconomique(120), plancherEconomique(30)], [90, 90, 85, 50]);
  const t = structuredClone(TARIFS); t.longueDistance.economiqueMinimum = 110; t.longueDistance.economiqueKmMinimum = 100;
  egal([plancherEconomique(150, undefined, t), plancherEconomique(110, undefined, t), plancherEconomique(90, undefined, t)], [110, 110, 85]);
  // 280 km : le calcul (détour + temps) dépasse le minimum, c'est lui qui compte
  const e = etudierPrix({ service: "livraison", km: 280, minutes: 190 });
  const eco = e.niveaux.find((x) => x.id === "economique").prix;
  vrai(eco > 90);
  egal(eco, 150);
});
test("Économique Beer Sheva : rentabilité réelle (pas de vente à perte)", () => {
  const r = rentabiliteEconomique(150, 105, 90);
  egal([r.seuilMinimum, r.seuilObjectif], [7, 8]);
  vrai(r.exemples[0].gain < 0); // 3 envois seulement : perte, la tournée ne doit pas partir
  const e = etudierPrix({ service: "livraison", km: 150, minutes: 105 });
  vrai(e.niveaux.find((x) => x.id === "economique").gainMarginal > 0); // ajouté à une course déjà payée : rentable
});
test("réglages : les paramètres longue distance et Eilat sont dans Réglages › Tarifs", () => {
  const ch = TARIFS_EDITABLES.map((c) => c.chemin);
  for (const c of ["longueDistance.economiqueMinimum", "longueDistance.economiqueKmMinimum", "eilat.coutKm", "eilat.heureDediee", "eilat.pauseMinutes", "eilat.fraisSupplementaires", "eilat.envoisTournee", "eilat.margeFourchette"]) vrai(ch.includes(c), c);
  egal(TARIFS_DEPART["longueDistance.economiqueMinimum"], 90);
});
test("le moteur : sans formule = à choisir avec les 3 montants ; avec formule = prix estimatif", () => {
  const d = { service: "livraison", date: "2026-12-08", heure: "10:00", aller: { km: 68.6, minutes: 55 } };
  const a = calculer(d);
  vrai(a.ok && a.devis && a.details.formules.length === 3);
  const b = calculer({ ...d, formuleLD: "standard" });
  vrai(b.ok && !b.devis);
  egal(b.total, 220);
  vrai(/Standard/.test(b.lignes[0].libelle));
});
