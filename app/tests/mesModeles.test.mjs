// TESTS DU LOT 4 « MES MODÈLES » (3 dec. 2026)
import { test, egal, vrai, section } from "./outils.mjs";
import * as M from "../src/pricing/mesModeles.js";
import { pageVide, changerModele } from "../src/pricing/pagesPro.js";

section("Mes modèles (lot 4)");
test("enregistrer le style d'une page : couleurs, polices, disposition, jamais textes ni photos", () => {
  const p = { ...changerModele(pageVide({ nomCommercial: "Lou" }), "glamour"), couleurs: { ...changerModele(pageVide({}), "glamour").couleurs, accent: "#123456" } };
  const m = M.modeleDepuisPage(p, "Rose pour Lou", 5);
  egal(m.couleurs.accent, "#123456"); egal(m.base, "glamour"); egal(m.nom, "Rose pour Lou");
  egal(Object.keys(m).sort().join(), "base,couleurs,creeLeMs,disposition,id,nom,policeTexte,policeTitre");
});
test("appliquer : le style change, textes et photos restent", () => {
  const p = { ...pageVide({ nomCommercial: "Avi" }), nom: "Garage Avi", galerie: ["abc"] };
  const m = M.normaliserMonModele({ id: "m1", nom: "Bleu", base: "business", couleurs: { accent: "#0000ff" } });
  const q = M.appliquerMonModele(p, m);
  egal(q.couleurs.accent, "#0000ff"); egal(q.modele, "business"); egal(q.nom, "Garage Avi"); egal(q.galerie.join(), "abc");
});
test("lecture tolérante : couleur ou disposition invalide remplacée par celle du modèle de base", () => {
  const m = M.normaliserMonModele({ id: "m1", base: "luxe", couleurs: { fond: "rouge" }, disposition: { entete: "pirate" }, policeTitre: "inconnue" });
  egal(m.couleurs.fond, "#0e0c0d"); egal(m.disposition.entete, "plein"); egal(m.policeTitre, "cormorant");
  egal(M.lireMesModeles("{cassé").length, 0);
});
test("même nom = remplacé, 20 modèles au plus", () => {
  let l = [];
  for (let i = 0; i < 25; i++) l = M.ajouterMonModele(l, M.normaliserMonModele({ id: "m" + i, nom: "Mod " + i }));
  egal(l.length, 20);
  l = M.ajouterMonModele(l, M.normaliserMonModele({ id: "x", nom: "MOD 24" }));
  egal(l.length, 20); egal(l[0].id, "x"); egal(l.filter((m) => m.nom.toLowerCase() === "mod 24").length, 1);
});
