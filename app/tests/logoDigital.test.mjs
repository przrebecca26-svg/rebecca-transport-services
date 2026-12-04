// 4 déc. 2026 : option « logo » du Digital (prix de la grille, modifiable, remise, offerte)
import { section, test, egal, vrai } from "./outils.mjs";
import { EXTRAS_DEFAUT, calculTarif, contratDepuisTarif } from "../src/pricing/pagesPro.js";
section("Option logo du Digital");
const g = { vitrine: { creation: 490, mois: 59 }, business: { creation: 990, mois: 99 }, modules: [], extras: [{ id: "logo", nom: "Création de logo", creation: 290 }, { id: "logoplus", nom: "Logo + déclinaisons", creation: 490 }] };
test("sans option : prix de la vitrine seul", () => egal(calculTarif({}, g, "vitrine", []).totalCreation, 490));
test("logo ajouté : +290 ₪ à la création, rien par mois", () => { const c = calculTarif({ extras: ["logo"] }, g, "vitrine", []); egal([c.totalCreation, c.totalMensuel], [780, 59]); });
test("prix du logo changé à la main", () => egal(calculTarif({ extras: ["logo"], options: { logo: { creation: 200 } } }, g, "vitrine", []).totalCreation, 690));
test("logo offert", () => { const c = calculTarif({ extras: ["logoplus"], options: { logoplus: { offerte: true } } }, g, "vitrine", []); egal(c.totalCreation, 490); vrai(c.lignes[1].offerte); });
test("remise en % appliquée aussi au logo", () => egal(calculTarif({ extras: ["logo"], remisePct: 10 }, g, "vitrine", []).totalCreation, 702));
test("contrat figé avec l'option", () => { const k = contratDepuisTarif({ extras: ["logo"] }, g, "vitrine", [], 1); egal(k.extras, ["logo"]); egal(k.lignes[1].nom, "Création de logo"); });
test("grille enregistrée avant le 4 déc. (sans extras) : logo à 290 ₪ quand même", () => egal(calculTarif({ extras: ["logo"] }, { vitrine: { creation: 490, mois: 59 } }, "vitrine", []).totalCreation, 780));
test("options de départ : 290 et 490 ₪", () => egal(EXTRAS_DEFAUT.map((x) => x.creation), [290, 490]));
