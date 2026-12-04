// 4 déc. 2026 : traduction française sous les fiches remplies en hébreu
import { section, test, egal, vrai } from "./outils.mjs";
import { annuairePublic, champsEnHebreu, contientHebreu, normaliserDossier, rechercherPros, traductionDe, traductionsManquantes, villesDesFiches } from "../src/pricing/pros.js";

section("Traduction française des fiches en hébreu");
const cats = [{ id: "travaux", nom: "Travaux", visible: true }];
const levi = { id: "pmwyn2p7p6yg9", statut: "accepte", actif: true, categorie: "travaux", nomCommercial: "לוי הטכנאי", metier: "תיקון כל מוצרי החשמל", description: "אני טכנאי מוצרי חשמל מכונות כביסה", villes: "תל אביב", zone: "כל אזור המרכז", whatsapp: "0584167625" };
const fr = { id: "abc123", statut: "accepte", actif: true, categorie: "travaux", nomCommercial: "Plombier Dupont", metier: "Plomberie", description: "Fuites", villes: "Netanya" };

test("détection de l'hébreu", () => { vrai(contientHebreu("לוי")); vrai(!contientHebreu("Lévi")); });
test("champs à traduire", () => egal(champsEnHebreu(levi).map((c) => c.v), ["nomCommercial", "metier", "description", "villes", "zone"]));
test("traduction initiale de Levi publiée sous l'hébreu", () => {
  const [f] = annuairePublic([levi], cats, "2026-12-04");
  egal(f.nomCommercial, "לוי הטכנאי", "l'hébreu reste");
  egal(f.traductionFr.nomCommercial, "Levi le technicien");
  egal(f.traductionFr.villes, "Tel-Aviv");
});
test("traduction écrite par Rebecca prioritaire", () => {
  const d = normaliserDossier({ ...levi, traductionFr: { metier: "Réparation d'électroménager" } });
  egal(traductionDe(d).metier, "Réparation d'électroménager");
  egal(traductionDe(d).nomCommercial, "Levi le technicien");
});
test("fiche en français : aucune traduction", () => {
  const [f] = annuairePublic([fr], cats, "2026-12-04");
  vrai(!("traductionFr" in f));
});
test("traduction d'un champ non hébreu ignorée", () => egal(traductionDe({ ...fr, traductionFr: { metier: "x" } }), {}));
test("manquantes", () => egal(traductionsManquantes({ ...levi, id: "nouveau" }).length, 5));
test("recherche en français trouve la fiche hébreu", () => {
  const l = annuairePublic([levi, fr], cats, "2026-12-04");
  egal(rechercherPros(l, { texte: "lave-vaisselle" }).map((f) => f.id), ["pmwyn2p7p6yg9"]);
  egal(rechercherPros(l, { ville: "Tel-Aviv" }).map((f) => f.id), ["pmwyn2p7p6yg9"]);
  vrai(villesDesFiches(l).includes("Tel-Aviv"));
});
test("longueur limitée", () => egal(normaliserDossier({ traductionFr: { nomCommercial: "x".repeat(300) } }).traductionFr.nomCommercial.length, 80));
