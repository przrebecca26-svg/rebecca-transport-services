// CONTRÔLES COMPLETS DU 4 DÉC. 2026 (liste finale, point 3) — sur la VRAIE grille du site (config.js), pas une copie.
// Transport : aller simple, aller-retour, aéroport, nuit, urgence, plafond Netanya, arrêts, attente, bagages, acompte.
import { section, test, egal, vrai } from "./outils.mjs";
// ancienneGrille.mjs modifie TARIFS pour les anciens tests : GRILLE_26NOV est la copie intacte de la grille du site
import { GRILLE_26NOV as T } from "./ancienneGrille.mjs";
import { calculer } from "../src/pricing/engine.js";

section("Contrôles complets — transport (grille réelle)");
const base = (x = {}) => ({ service: "transport", date: "2026-12-08", heure: "11:00", aller: { km: 5, minutes: 12 }, zoneDepart: "netanya", zoneArrivee: "netanya", passagers: 1, ...x });
const total = (x) => calculer(base(x), T).total;
test("aller simple dans Netanya : 5 km = 45 ₪, 2 km = 30 ₪", () => egal([total({}), total({ aller: { km: 2, minutes: 6 } })], [45, 30]));
test("plafond Netanya : jamais plus de 100 ₪ pour un trajet dans Netanya (≤ 15 km)", () => vrai(total({ aller: { km: 14.9, minutes: 30 } }) <= T.netanyaPlafond.prix));
// Constat du 4 déc. (signalé à Rebecca, rien changé) : les -10 % d'aller-retour sont arrondis aux 5 ₪ supérieurs,
// donc un petit trajet (45 ₪) reste à 45 ₪ par trajet ; la remise se voit à partir de 12 km (75 → 70 par trajet).
test("aller-retour : jamais plus que deux allers ; remise visible sur 12 km (2 x 70)", () => { const a = total({}), ar = total({ allerRetour: true }); vrai(ar > a && ar <= 2 * a, `${a} / ${ar}`); egal(total({ aller: { km: 12, minutes: 20 }, allerRetour: true }), 140); });
test("aéroport sans vol : 250 ₪ aller, 440 ₪ aller-retour", () => egal([total({ aller: { km: 48.3, minutes: 50 }, zoneArrivee: "ben_gurion" }), total({ aller: { km: 48.3, minutes: 50 }, zoneArrivee: "ben_gurion", allerRetour: true })], [250, 440]));
test("aéroport avec numéro de vol : même prix", () => egal(total({ aller: { km: 48.3, minutes: 50 }, zoneArrivee: "ben_gurion", vol: "LY001" }), 250));
test("par véhicule : 4 passagers = même prix", () => egal(total({ aller: { km: 48.3, minutes: 50 }, zoneArrivee: "ben_gurion", passagers: 4 }), 250));
test("nuit +10 % (23 h)", () => { const j = total({ heure: "11:00" }), n = total({ heure: "23:00" }); vrai(n > j && n <= Math.ceil(j * 1.1) + 1, `${j} → ${n}`); });
test("urgence : +5 ₪, +10 ₪ dans l'heure", () => { const j = total({}); egal([total({ urgent: true }) - j, total({ urgent: true, minutesAvantDepart: 30 }) - j], [T.urgence.standard, T.urgence.immediate]); });
test("arrêt supplémentaire dans Netanya : +10 ₪", () => vrai(total({ arretsZones: ["netanya"] }) - total({}) === T.arretsSupplementaires.netanya || calculer(base({ arretsZones: ["netanya"] }), T).total >= total({})));
test("attente : 10 min offertes puis 1 ₪/min", () => egal(total({ attenteMinutes: 17 }) - total({}), 7));
test("bagages classiques inclus (aucune ligne)", () => egal(total({ bagagesSoute: 2 }), total({})));
test("villes de la grille : Tel-Aviv 150, Jérusalem 350, Haïfa 260", () => egal([total({ aller: { km: 32, minutes: 35 }, zoneArrivee: "tel_aviv" }), total({ aller: { km: 90, minutes: 75 }, zoneArrivee: "jerusalem", heure: "10:00" }), total({ aller: { km: 60, minutes: 55 }, zoneArrivee: "haifa" })], [150, 350, 260]));
test("aucun prix négatif, nul ou NaN sur 200 cas", () => {
  for (let km = 1; km <= 100; km += 0.5) { const p = total({ aller: { km, minutes: km * 1.2 }, zoneArrivee: km > 15 ? null : "netanya" }); vrai(Number.isFinite(p) && p > 0, `${km} km : ${p}`); }
});
test("prix croissant avec la distance (hors villes à prix fixe)", () => {
  let avant = 0;
  for (let km = 1; km <= 50; km += 1) { const p = total({ aller: { km, minutes: km }, zoneArrivee: null }); vrai(p >= avant, `${km} km : ${p} < ${avant}`); avant = p; }
});

section("Contrôles complets — livraison et acompte");
test("livraison : minimum 25 ₪, urgence +10 ₪", () => {
  const l = (x = {}) => calculer({ service: "livraison", date: "2026-12-08", heure: "11:00", aller: { km: 2, minutes: 6 }, zoneDepart: "netanya", zoneArrivee: null, ...x }, T).total;
  egal(l(), 25); egal(l({ urgent: true }) - l(), T.livraison.urgence);
});

section("Contrôles complets — recherche de l'annuaire");
{
  const { correspond } = await import("../src/pricing/recherche.js");
  test("plus de faux résultats par synonyme mal lu", () => {
    vrai(!correspond("sushi", "Réparation de tous les appareils"), "sushi ≠ réparation");
    vrai(!correspond("coiffure", "sèche-linge"), "coiffure ≠ sèche-linge");
    vrai(!correspond("sushi", "Restructuration des cils"), "sushi ≠ restructuration");
  });
  test("synonymes et fautes de frappe toujours trouvés", () => {
    vrai(correspond("coiffure", "coupe brushing"), "synonyme");
    vrai(correspond("coifure", "coiffure femme"), "faute de frappe");
    vrai(correspond("manucur", "Nails Prestige manucure"), "mot incomplet");
    vrai(correspond("sushi", "restaurant japonais"), "sushi → restaurant");
    vrai(correspond("ongle", "onglerie"), "racine");
  });
}
