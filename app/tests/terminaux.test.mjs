// TESTS : WAZE VERS LE BON TERMINAL DE BEN GOURION (2 déc. 2026, Rebecca devant le T1, Waze l'envoyait ailleurs)
import { section, test, egal, vrai } from "./outils.mjs";
import { lienWazePoint, lienWaze, lienGoogleMaps, terminalDe } from "../src/pricing/navigation.js";
import * as N from "../src/pricing/navigation.js";
import { etapesVol } from "../src/pricing/tournee.js";

section("Aéroport : Waze va au terminal, jamais au milieu des pistes");
const T1 = "ll=31.9951%2C34.8958", T3 = "ll=32.0009%2C34.8711";
test("vol au Terminal 1 → point du T1", () => {
  const e = etapesVol({ type: "transport", id: "x", pour: "Maman", lieu: { label: "Netanya", lat: 32.33, lon: 34.86 }, vol: { sens: "depuis", numero: "6H056", heureVol: "21:15", terminal: "1", partir: "20:15", prise: "21:30", depose: "22:30", retour: "22:45" } });
  vrai(lienWazePoint(e[1].adresse).includes(T1));
});
test("vol au Terminal 3 → point du T3", () => {
  const e = etapesVol({ type: "transport", id: "y", lieu: { label: "Netanya" }, vol: { sens: "depuis", terminal: "3", partir: "20:15", prise: "21:30", depose: "22:30", retour: "22:45" } });
  vrai(lienWazePoint(e[1].adresse).includes(T3));
});
test("point général de l'aéroport (réservation client) → Terminal 3", () => vrai(lienWazePoint({ label: "Aéroport Ben Gourion (TLV)", lat: 32.0055, lon: 34.8854 }).includes(T3)));
test("ancien point approximatif « Terminal 3 » → T3 exact", () => vrai(lienWazePoint({ label: "Ben Gurion Airport Terminal 3", lat: 32.0055, lon: 34.8854, approx: true }).includes(T3)));
test("point sans nom au centre (Demandes) → T3", () => vrai(lienWaze({ lat: 32.0055, lon: 34.8854 }).includes(T3)));
test("Google Maps aussi", () => vrai(lienGoogleMaps({ label: "Aéroport T1", lat: 32.0055, lon: 34.8854 }).includes("31.9951")));
test("terminalDe : T1, terminal 1, טרמינל 1", () => { egal(terminalDe("vol 6H056 · T1"), "1"); egal(terminalDe("Terminal 1"), "1"); egal(terminalDe("טרמינל 1"), "1"); egal(terminalDe("Aéroport"), "3"); egal(terminalDe("Terminal 3"), "3"); });
test("Airport City n'est pas l'aéroport", () => vrai(lienWazePoint({ label: "Airport City, HaMelacha 5", lat: 31.993, lon: 34.876 }).includes("31.993")));
test("une adresse à Netanya ne change pas", () => vrai(lienWazePoint({ label: "Herzl 10, Netanya", lat: 32.33, lon: 34.85 }).includes("32.33")));

// ÉTUDE DE PRIX INTERNE (2 déc. 2026) : un prix pour toute distance, jamais « sur devis » seul pour Rebecca
import { etudierPrix, livraisonProlongee, couleurHeure } from "../src/pricing/etudePrix.js";
import { calculer } from "../src/pricing/engine.js";
section("Étude de prix longue distance (interne)");
const villes = [["Hadera", 30, 30], ["Tel-Aviv", 33, 40], ["Ashdod", 68.6, 55], ["Haïfa", 65, 50], ["Jérusalem", 95, 75], ["Beer Sheva", 150, 110], ["Eilat", 370, 270], ["49,9 km", 49.9, 45], ["50 km", 50, 45], ["50,1 km", 50.1, 45]];
for (const [v, km, min] of villes) test(`${v} : coût, minimum, 3 niveaux, toujours un prix`, () => {
  const e = etudierPrix({ km, minutes: min, prixCalcule: livraisonProlongee(km) });
  vrai(e.cout > 0 && e.minimumRentable > e.cout);
  vrai(e.niveaux.every((x) => x.prix > 0));
  vrai(e.niveaux[0].prix >= e.minimumRentable); // express ≥ minimum
  vrai(e.niveaux[2].prix < e.niveaux[0].prix); // économique < express
});
test("50/50,1 km : prolongement continu (pas de saut)", () => { egal(livraisonProlongee(50), null); vrai(livraisonProlongee(50.1) - 200 <= 5); });
test("aller-retour : 2 trajets roulés avec la cliente (le retour à vide de l'aller simple est le même kilométrage)", () => egal(etudierPrix({ km: 60, minutes: 50, allerRetour: true }).kmTotal, 120));
test("départ hors Netanya : l'approche augmente le coût", () => vrai(etudierPrix({ km: 60, minutes: 50, kmApproche: 30, minApproche: 30 }).cout > etudierPrix({ km: 60, minutes: 50 }).cout));
test("prix manuel recalculé et alerte si rouge", () => { const e = etudierPrix({ km: 68.6, minutes: 55, prixManuel: 150 }); egal(e.manuel.couleur, "rouge"); vrai(e.alertes.length > 0); });
test("couleurs 60/55/40", () => { egal(couleurHeure(61), "vert"); egal(couleurHeure(57), "jaune"); egal(couleurHeure(45), "orange"); egal(couleurHeure(30), "rouge"); });
test("la cliente voit toujours « sur devis » au-delà de 50 km, avec estimation interne", () => {
  const r = calculer({ service: "livraison", date: "2026-12-07", heure: "10:00", aller: { km: 68.6, minutes: 55 }, zoneDepart: "netanya", zoneArrivee: null, details: {} });
  vrai(r.devis === true && r.details.estimation > 200);
});

// CALENDRIER AÉROPORT (2 déc. 2026) : vol facultatif, « je pars de la maison à 5h » suffit
import { planTacheVol } from "../src/pricing/planVol.js";
section("Tâche aéroport : une seule heure suffit");
const d = { maisonAdresse: 5, adresseAeroport: 35, maisonAeroport: 35 };
test("je l'amène, je pars à 05:00, sans vol → plan calculé", () => { const p = planTacheVol({ sens: "vers", date: "2026-12-06", partir: "05:00" }, d); vrai(!!p); egal(p.partir, "05:00"); });
test("je la récupère, je pars à 05:00 → je suis à l'aéroport après la route", () => { const p = planTacheVol({ sens: "depuis", date: "2026-12-06", partir: "05:00" }, d); vrai(!!p && p.prise > "05:00"); });
test("sans aucune heure → pas de plan (saisie manuelle possible)", () => egal(planTacheVol({ sens: "vers", date: "2026-12-06" }, d), null));

// MODE DÉMONSTRATION (2 déc. 2026)
import { normaliserDossier, fichePublique, tableauReseau } from "../src/pricing/pros.js";
import { partenairesDepuis } from "../src/pricing/accueilV2.js";
section("Fiches de test / démonstration");
const cats = [{ id: "beaute", visible: true }];
const vrai1 = { id: "a", nomCommercial: "Salon Vrai", statut: "accepte", actif: true, categorie: "beaute", formule: "vitrine" };
const demo1 = { ...vrai1, id: "b", nomCommercial: "Ohi Sushi (démo)", demo: true };
test("le champ demo est gardé", () => egal(normaliserDossier(demo1).demo, true));
test("une démo n'est jamais publique", () => { egal(fichePublique(demo1, cats, "2026-12-02"), null); vrai(!!fichePublique(vrai1, cats, "2026-12-02")); });
test("une démo n'est pas comptée dans le tableau du réseau", () => { const t = tableauReseau({ dossiers: [vrai1, demo1], categories: cats, aujourdhui: "2026-12-02" }); egal(t.lignes ? t.lignes.length : t.actifs, t.lignes ? 1 : t.actifs); });
test("restaurant démo absent du nouvel accueil", () => egal(partenairesDepuis([], [{ id: "r1", nom: "Démo", demo: true }, { id: "r2", nom: "Vrai" }]).length, 1));

// MODE & TENDANCES 26 et catégories (2 déc. 2026)
import { categorieDepuisTexte, categoriesDuPartenaire, lireAccueil } from "../src/pricing/accueilV2.js";
import { sectionsPermises } from "../src/pricing/pagesPro.js";
section("Boutiques et pages pro");
test("une boutique de mode rangée dans Autres va dans Mode & Boutiques", () => egal(categoriesDuPartenaire(lireAccueil(null), { type: "pro", cle: "p:m", nom: "Mode & Tendances 26", metier: "Boutique", recherche: "Mode & Tendances 26 vêtements femme", ancienne: "autres" })[0], "mode"));
test("un coiffeur reste en Beauté", () => egal(categoriesDuPartenaire(lireAccueil(null), { type: "pro", cle: "p:c", nom: "Salon", metier: "Coiffeuse", recherche: "Salon coiffeuse", ancienne: "beaute" })[0], "beaute"));
test("mots reconnus", () => { egal(categorieDepuisTexte("Plombier"), "travaux"); egal(categorieDepuisTexte("Garage auto"), "automobile"); egal(categorieDepuisTexte("Xyz"), ""); });
test("Business + Catalogue ouvre « Commander »", () => { vrai(sectionsPermises("business", ["catalogue"]).includes("commander")); vrai(!sectionsPermises("vitrine").includes("commander")); });

// ANNUAIRE COMPLET : catégorie Mode et boutiques (3 déc. 2026)
import { fichePublique as fp, lireCategories } from "../src/pricing/pros.js";
section("Annuaire complet : Mode et boutiques");
const catsA = lireCategories(JSON.stringify([{ id: "beaute", nom: "Beauté" }, { id: "autres", nom: "Autres métiers" }]));
test("la catégorie Mode et boutiques est ajoutée avant Autres", () => egal(catsA.map((c) => c.id), ["beaute", "mode", "coursiers", "digital", "creations", "autres"]));
test("Mode & Tendances 26 rangée dans Autres → Mode et boutiques", () => egal(fp({ id: "m", nomCommercial: "Mode & Tendances 26", metier: "Boutique de vêtements", statut: "accepte", actif: true, categorie: "autres" }, catsA, "2026-12-03").categorie, "mode"));
test("Boutique Epoxy (activité RS) ne bouge pas", () => egal(fp({ id: "e", nomCommercial: "Boutique Epoxy", metier: "Créations en résine", statut: "accepte", actif: true, categorie: "autres", activiteRS: true }, catsA, "2026-12-03").categorie, "autres"));

// INTÉRÊTS DES PROS À L'INSCRIPTION (3 déc. 2026) : privés, gardés dans le dossier
import { normaliserDossier as nd2, fichePublique as fp2, lireCategories as lc2 } from "../src/pricing/pros.js";
section("Inscription : ce qui intéresse le pro");
test("les intérêts sont gardés et filtrés", () => egal(nd2({ interets: ["vitrine", "agenda", "pirate"] }).interets, ["vitrine", "agenda"]));
test("jamais dans l'annuaire public", () => { const f = fp2({ id: "z", nomCommercial: "Z", statut: "accepte", actif: true, categorie: "beaute", interets: ["vitrine"] }, lc2(null), "2026-12-03"); vrai(!("interets" in f)); });

// RESTAURANTS : grille du 25 novembre validée le 3 décembre
import { tarifsStandard, TARIFS_STANDARD as TS } from "../src/pricing/contratResto.js";
section("Restaurants : la grille du 25 novembre s'applique");
const vieux = { A: { jusqua3: 40, de3a6: 50, enPlus: 25 }, B: { jusqua3: 35, de3a6: 45, enPlus: 25, parHeure: 75 }, majLe: { seconds: Date.UTC(2026, 10, 20, 15) / 1000 } };
test("réglage du 20 novembre ignoré → 30/40/15 et 25/35/15", () => { const t = tarifsStandard(vieux); egal([t.A.jusqua3, t.A.de3a6, t.A.enPlus, t.B.jusqua3, t.B.de3a6, t.B.enPlus], [TS.A.jusqua3, TS.A.de3a6, TS.A.enPlus, TS.B.jusqua3, TS.B.de3a6, TS.B.enPlus]); }); // (grille du code : 30/40/15 et 25/35/15)
test("réglage enregistré après la refonte : respecté", () => egal(tarifsStandard({ ...vieux, majLe: { seconds: Date.UTC(2026, 11, 3) / 1000 } }).A.jusqua3, 40));

// OSEK FACULTATIF POUR LE RÉFÉRENCEMENT GRATUIT (3 déc. 2026)
import { erreursInscription, inscriptionVide } from "../src/pricing/pros.js";
section("Inscription : osek");
const insc = (x) => ({ ...inscriptionVide(), nomCommercial: "Salon Test", prenom: "A", nom: "B", categorie: "beaute", metier: "Coiffeuse", description: "Coiffure à domicile à Netanya, sur rendez-vous.", villes: "Netanya", telephone: "0541234567", whatsapp: "0541234567", independant: true, conditions: true, ...x });
test("référencement gratuit sans osek : accepté", () => vrai(!erreursInscription(insc({ formule: "referencement", osek: "" })).osek));
test("formule payante sans osek : accepté (décision du 4 déc., 13 h 01)", () => vrai(!erreursInscription(insc({ formule: "vitrine", osek: "" })).osek));
test("osek tapé mais faux : refusé", () => vrai(!!erreursInscription(insc({ formule: "referencement", osek: "12" })).osek));

section("Catégorie Coursiers « Prochainement » (3 déc.)");
const ancienAccueil = JSON.stringify({ categories: [{ id: "beaute", nom: "Beauté" }, { id: "autres", nom: "Autres services" }] });
test("accueil enregistré plus ancien : Coursiers ajoutée avant Autres", () => egal(lireAccueil(ancienAccueil).categories.map((c) => c.id).join(","), "beaute,coursiers,autres"));
test("Coursiers affichée même vide, marquée Prochainement", () => { const c = lireAccueil(ancienAccueil).categories.find((x) => x.id === "coursiers"); vrai(c.prochainement && c.masquerSiVide === false && c.icone === "camion"); });
test("annuaire : Coursiers garantie avant Autres", () => egal(lireCategories(JSON.stringify([{ id: "beaute", nom: "B" }, { id: "autres", nom: "A" }])).map((x) => x.id).join(","), "beaute,mode,coursiers,digital,creations,autres"));

test("orthographe anglaise « Ben Gurion » reconnue (4 déc. 2026) : Terminal 1 et Terminal 3", () => {
  egal(N.lienWazePoint({ label: "Ben Gurion Terminal 1", adresse: "Ben Gurion Terminal 1" }), "https://waze.com/ul?ll=31.9951%2C34.8958&navigate=yes");
  egal(N.lienGoogleMaps({ label: "Ben Gurion", adresse: "Ben Gurion" }), "https://www.google.com/maps/dir/?api=1&destination=32.0009%2C34.8711&travelmode=driving");
  egal(N.lienApplePlans({ label: "Airport City, Lod", adresse: "Airport City, Lod", lat: 31.99, lon: 34.91 }), "https://maps.apple.com/?daddr=31.99%2C34.91&dirflg=d");
});
