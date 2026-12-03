// Longue distance côté cliente (3 déc. 2026) : toujours un montant calculé, 3 formules, Eilat Économique en attente
import { test, egal, vrai } from "./outils.mjs";
import { formulesLongueDistance } from "../src/pricing/etudePrix.js";
import { calculer } from "../src/pricing/engine.js";

const prix = (km, min) => formulesLongueDistance(km, min).map((f) => f.prix);
test("repères validés : Ashdod, Haïfa, Jérusalem, Beer Sheva, Eilat", () => {
  egal(prix(68.6, 55).join("/"), "300/220/65");
  egal(prix(63, 50).join("/"), "275/205/65");
  egal(prix(92, 75).join("/"), "400/295/85");
  egal(prix(150, 105).join("/"), "610/450/90");
  const e = formulesLongueDistance(360, 240);
  egal(e[0].prix + "/" + e[1].prix, "1430/1045");
  egal(e[2].prix, null);
  vrai(/Eilat/.test(e[2].note));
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
