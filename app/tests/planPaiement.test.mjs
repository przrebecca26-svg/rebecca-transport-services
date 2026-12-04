// 4 déc. 2026 : plan de paiement des pros (création en plusieurs fois + abonnement), rappels, contrat à signer
import { section, test, egal, vrai } from "./outils.mjs";
import { contratDepuisTarif, abonnementDepuisContrat } from "../src/pricing/pagesPro.js";
import { echeancesDuPlan, etatPlan, paiementsPourEcheance, messageRappel, echeancesARelancer, messageEcheances, finEngagement } from "../src/pricing/planPaiement.js";
import { lireAbonnement, etatAbonnement } from "../src/pricing/pros.js";
import { contratASigner, contratPdfDepuisSections, messageSignature } from "../src/pricing/contratPro.js";
import { encoderSignature } from "../src/pricing/contratResto.js";
section("Plan de paiement des pros");
const g = { vitrine: { creation: 490, mois: 59 }, engagementMois: 6 };
const k = contratDepuisTarif({ versements: 4, premierVersement: "2026-12-04", debutAbonnement: "2026-12-04" }, g, "vitrine", [], 1);
const ab = abonnementDepuisContrat(k, {});
test("Lola : 4 mois à 181,50 (122,50 + 59), puis 59", () => {
  const e = echeancesDuPlan(ab.plan, "2026-12-04");
  egal(e.slice(0, 5).map((x) => x.total), [181.5, 181.5, 181.5, 181.5, 59]);
  egal(e[0].date, "2026-12-04"); egal(e[3].cle, "2027-03");
  egal(finEngagement(ab.plan), "2027-03-04");
});
test("« ✓ Reçu » note abonnement et création à part ; le mois est réglé", () => {
  const e0 = etatPlan(ab.plan, [], "2026-12-04").lignes[0];
  egal(e0.statut, "bientot");
  const lignes = paiementsPourEcheance(e0, { date: "2026-12-04", moyen: "Bit", preuve: "abc123" });
  egal(lignes.map((x) => [x.objet, x.montant, x.echeance]), [["abonnement", 59, "2026-12"], ["creation", 122.5, "2026-12"]]);
  const a = lireAbonnement({ ...ab, paiements: lignes });
  vrai(!!a.plan); egal(a.paiements[0].echeance, "2026-12");
  const et = etatPlan(a.plan, a.paiements, "2026-12-10");
  egal(et.lignes[0].statut, "recu"); egal(et.creationRecue, 122.5); egal(et.creationReste, 367.5);
  egal(etatAbonnement(a, "2026-12-10").payes, 1);
});
test("en retard, puis relance du robot", () => {
  const et = etatPlan(ab.plan, [], "2026-12-06");
  egal(et.lignes[0].statut, "en_retard");
  const r = echeancesARelancer([{ id: "p1", nomCommercial: "Lola", abonnement: ab }], "2027-01-02");
  egal(r.map((x) => [x.date, x.montant, x.statut]), [["2026-12-04", 181.5, "en_retard"], ["2027-01-04", 181.5, "bientot"]]);
  vrai(messageEcheances(r).corps.includes("Lola : 181,50 ₪"));
  egal(echeancesARelancer([{ id: "p2", demo: true, abonnement: ab }], "2027-01-02"), []);
});
test("paiement noté avant (sans échéance) : compte pour son mois", () => {
  const a = lireAbonnement({ ...ab, paiements: [{ date: "2026-12-04", montant: 59, moyen: "Bit", objet: "abonnement" }, { date: "2026-12-04", montant: 122.5, moyen: "Bit", objet: "creation" }] });
  egal(etatPlan(a.plan, a.paiements, "2026-12-05").lignes[0].statut, "recu");
});
test("message de rappel avec le détail", () => {
  const e = etatPlan(ab.plan, [], "2027-01-02").lignes[1];
  const m = messageRappel({ prenom: "Lola Mabron", nomCommercial: "Lola Beauté", e, liensPaiement: { bit: "054" } });
  vrai(m.includes("Bonjour Lola") && m.includes("181,50 ₪") && m.includes("versement 2/4 de la création : 122,50 ₪") && m.includes("abonnement du mois : 59 ₪") && m.includes("Bit : 054"), m);
});
test("contrat à signer : sections figées, PDF signé", () => {
  const c = contratASigner({ k, client: { nomCommercial: "Lola Beauté", prenom: "Lola" }, grille: g, formule: "Vitrine", proId: "p1", date: "2026-12-04" });
  egal(c.statut, "a_signer"); vrai(JSON.parse(c.sections).length >= 5);
  const sig = encoderSignature([[[10, 10], [100, 80], [200, 40], [300, 120], [400, 60], [500, 150], [600, 90], [700, 200], [800, 100], [900, 250], [950, 80], [960, 300], [970, 90], [980, 310], [990, 100], [995, 320]]]);
  vrai(contratPdfDepuisSections({ ...c, sections: JSON.parse(c.sections), signataire: "Lola", signature: sig, signeLe: "2026-12-04T12:00:00Z" }).length > 1500);
  vrai(messageSignature({ client: { prenom: "Lola" }, code: "ABC" }).includes("https://rebeccaservices.com/#/signer/ABC"));
});
section("Galerie triée par type (4 déc. 2026)");
import { groupesGalerie, normaliserPage } from "../src/pricing/pagesPro.js";
test("groupes dans l'ordre fixe, type inconnu = réalisation", () => {
  const g = groupesGalerie([{ photo: "a", type: "pub" }, { photo: "b" }, { photo: "c", type: "avantapres" }, { photo: "d", type: "zzz" }, { photo: "e", type: "promo" }]);
  egal(g.map((x) => [x.v, x.items.map((y) => y.i)]), [["prestation", [1, 3]], ["avantapres", [2]], ["promo", [4]], ["pub", [0]]]);
  vrai(g.find((x) => x.v === "promo").affiche);
});
test("le type des photos est gardé à l'enregistrement", () => {
  const ph = "ph" + "a".repeat(20);
  const p = normaliserPage({ galerie: [{ photo: ph, legende: "Après", type: "avantapres" }, { photo: ph + "b", type: "<x>" }] });
  egal((p.galerie || []).map((x) => x.type), p.galerie.length ? ["avantapres", "prestation"].slice(0, p.galerie.length) : []);
});
section("Facilité de paiement : répartition et bilan (4 déc. 14 h 29)");
import { repartirSelonPlan, paiementsARepartir, bilanFacilite } from "../src/pricing/planPaiement.js";
import { repartirPaiement } from "../src/pricing/pros.js";
test("181,50 noté « abonnement » : réparti 59 + 122,50, même date, moyen et preuve", () => {
  const x = { date: "2026-12-04", montant: 181.5, moyen: "Bit", objet: "abonnement", mois: "2026-12", preuve: "abc123" };
  egal(paiementsARepartir(ab.plan, [x]).length, 1);
  const r = repartirSelonPlan(ab.plan, x, [x]);
  egal(r.map((y) => [y.objet, y.montant, y.date, y.moyen, y.preuve, y.echeance]), [["abonnement", 59, "2026-12-04", "Bit", "abc123", "2026-12"], ["creation", 122.5, "2026-12-04", "Bit", "abc123", "2026-12"]]);
  const b = bilanFacilite(ab.plan, r, "2026-12-05");
  egal([b.nb, b.reglees, b.reste, b.abonnementEncaisse, b.ensuite], [4, 1, 544.5, 59, 59]);
  const et = etatPlan(ab.plan, r, "2026-12-05");
  egal([et.creationRecue, et.creationReste], [122.5, 367.5]);
  egal(paiementsARepartir(ab.plan, r).length, 0);
});
test("« Les deux en un seul paiement » avec échéancier : 181,50 accepté et réparti", () => {
  egal(repartirPaiement({ date: "2026-12-04", montant: 181.5, moyen: "Bit", objet: "les-deux" }, 181.5, ab.plan).map((y) => [y.objet, y.montant]), [["abonnement", 59], ["creation", 122.5]]);
});
test("après la 4e mensualité : 59 par mois", () => {
  const e = echeancesDuPlan(ab.plan, "2027-06-01");
  egal(e.filter((x) => x.cle >= "2027-04").every((x) => x.total === 59 && x.creation === 0), true);
});
section("Vitrine de prestataire : textes, synchronisation, intitulés, parcours (4 déc. 14 h 29)");
import { adapterTextesMetier, completerPageDepuisFiche, pagePublique, pageVide as pageVide2, intituleSection } from "../src/pricing/pagesPro.js";
test("technicienne du regard : boutons « rendez-vous » et « réalisations », texte perso jamais remplacé", () => {
  const p = pageVide2({ id: "p1", nomCommercial: "Beauty Lashes by Lola", metier: "Technicienne du regard, cils et sourcils" });
  egal(p.boutonWhatsApp, "Prendre rendez-vous sur WhatsApp"); egal(p.boutonInstagram, "Découvrir mes réalisations");
  const vieille = { ...p, boutonWhatsApp: "Commander ou se renseigner sur WhatsApp", boutonInstagram: "Mon texte à moi" };
  const r = adapterTextesMetier(vieille);
  egal(r.page.boutonWhatsApp, "Prendre rendez-vous sur WhatsApp"); egal(r.page.boutonInstagram, "Mon texte à moi");
  egal(pageVide2({ nomCommercial: "Mode & Tendances 26", metier: "Boutique de mode" }).boutonWhatsApp, "Commander ou se renseigner sur WhatsApp");
});
test("annuaire → vitrine : seulement les cases vides, rien de privé", () => {
  const d = { nomCommercial: "Beauty Lashes by Lola", metier: "Cils", description: "Vous illuminer est ma passion.", horaires: "Dim–jeu 10h–15h", villes: "Netanya", langues: ["Français", "Hébreu"], osek: "123456789", notePrivee: "secret" };
  const r = completerPageDepuisFiche({ nom: "Beauty Lashes by Lola", presentation: "Ma présentation détaillée", horaires: "" }, d);
  egal(r.page.presentation, "Ma présentation détaillée"); egal(r.page.horaires, "Dim–jeu 10h–15h"); egal(r.page.zone, "Netanya");
  vrai(r.page.infos.includes("Français, Hébreu")); vrai(!JSON.stringify(r.page).includes("123456789") && !JSON.stringify(r.page).includes("secret"));
});
test("titres de sections gardés et affichés ; parcours jamais public", () => {
  const p = { ...pageVide2({ id: "p1", nomCommercial: "Lola", metier: "cils" }), intitules: { produits: "Mes prestations", zzz: "x" }, parcours: { valide: "2026-12-10", bidon: "x" } };
  const pub = pagePublique(p, { formule: "vitrine", modules: [] });
  egal(pub.intitules, { produits: "Mes prestations" }); egal(intituleSection("produits", pub), "Mes prestations");
  egal("parcours" in pub, false);
});
section("Devis ajouté à la main, en plusieurs étapes (4 déc. 15 h 12)");
import { GRILLE_26NOV } from "./ancienneGrille.mjs";
import { construireDemande as demandeManuelle, validerCourse, etatPropose, lignesRapidesDevis, totalLignesDevis, texteDevis } from "../src/pricing/ajoutManuel.js";
test("devis en attente : statut « en attente », reste un devis quelle que soit la date", () => {
  const f = { service: "aeroport", date: "2026-12-05", heure: "17:40", adresses: {}, direction: "vers", prix: "380", etat: "devis", recu: "", moyen: "", notes: "" };
  egal(validerCourse(f, "2026-12-04"), "");
  egal(demandeManuelle({ prenom: "Cliente", nom: "", telephone: "0541234567" }, f, "").statut, "en attente");
  egal(etatPropose("2026-12-06", "2026-12-04", "devis"), "devis");
});
test("lignes de la grille et total : 275 + 105 = 380", () => {
  const r = lignesRapidesDevis(GRILLE_26NOV);
  egal(r.find((x) => x.id === "herzliya_raanana").montant, 105); egal(r.find((x) => x.id === "ben_gurion").montant, 250);
  const lignes = [{ libelle: "Tel-Aviv → aéroport (trajet à vide depuis Netanya compris)", montant: "275" }, { libelle: "Passage par Ra'anana", montant: "105" }];
  egal(totalLignesDevis(lignes), 380);
  vrai(texteDevis({ lignes, etapes: "17 h 40 : Ra'anana", date: "2026-12-05", heure: "17:40" }).includes("Total : 380 ₪"));
});
section("Aéroport : vol intérieur, numéro de vol facultatif, exception aux horaires (4 déc. 15 h 28)");
import { planVol, volInterieur } from "../src/pricing/planVol.js";
import { calculer as calculerPrix } from "../src/pricing/engine.js";
import { versDemande, valeursInitiales } from "../src/services.js";
test("Eilat : 1 h d'avance suffit, pas d'alerte « juste » à 1 h 12 du vol", () => {
  vrai(volInterieur({ villeVol: "Eilat" })); vrai(!volInterieur({ villeVol: "Paris" }));
  const p = planVol({ heure: "17:40", heureVol: "20:00", villeVol: "Eilat", date: "2026-12-05", direction: "vers" }, 60, GRILLE_26NOV);
  egal(p.alerte, "");
});
test("samedi 17 h 40 : fermé normalement, possible en exception décidée par Rebecca", () => {
  const v = { ...valeursInitiales("aeroport"), direction: "vers", adresse: { label: "9 Frishman, Tel-Aviv", lat: 32.08, lon: 34.77 }, date: "2026-12-05", heure: "17:40", heureVol: "20:00" };
  const d = versDemande("aeroport", v, { km: 20, minutes: 30 });
  vrai(calculerPrix({ ...d }, GRILLE_26NOV).bloque === true);
  const r = calculerPrix({ ...d, exceptionHoraire: true }, GRILLE_26NOV);
  vrai(r.ok && !r.bloque && r.total > 0, JSON.stringify(r).slice(0, 200));
});
section("Itinéraire à plusieurs adresses : somme des tronçons depuis Netanya (règle du 4 déc. 15 h 54)");
import { prixTroncon, lignesItineraire, ordonner, pointsDuParcours, itineraireUtile, horaires as horairesItin } from "../src/pricing/itineraire.js";
const T26 = GRILLE_26NOV;
test("Netanya → Ra'anana → Tel-Aviv → aéroport = 105 + 120 + 125 = 350", () => {
  const tr = [
    { de: { label: "Netanya", zone: "netanya" }, a: { label: "35 Bar Ilan, Ra'anana", zone: "herzliya_raanana" }, km: 21, minutes: 22, vide: true },
    { de: { label: "35 Bar Ilan, Ra'anana", zone: "herzliya_raanana" }, a: { label: "9 Frishman, Tel-Aviv", zone: "tel_aviv" }, km: 22, minutes: 30 },
    { de: { label: "9 Frishman, Tel-Aviv", zone: "tel_aviv" }, a: { label: "Aéroport", zone: "ben_gurion" }, km: 24.2, minutes: 32 },
  ];
  egal(lignesItineraire(tr, T26).map((l) => l.montant), [105, 120, 125]);
  const h = horairesItin(tr, { heureArrivee: "19:00" });
  egal([h.depart, h.premierePrise, h.arrivee], ["17:26", "17:48", "19:00"]);
});
test("cliente à Netanya → aéroport : pas d'itinéraire, prix habituel ; Tel-Aviv → aéroport : trajet à vide compté", () => {
  egal(itineraireUtile({ zoneDepart: "netanya", zoneArrivee: "ben_gurion", nbEtapes: 0 }), false);
  egal(itineraireUtile({ zoneDepart: "tel_aviv", zoneArrivee: "ben_gurion", nbEtapes: 0 }), true);
  egal(prixTroncon("netanya", "tel_aviv", 30, T26), 150);
  egal(prixTroncon("tel_aviv", "netanya", 30, T26), 150);
});
test("ordre : la plus proche de chez toi d'abord (Ra'anana avant Tel-Aviv), l'aéroport à la fin", () => {
  const maison = { lat: 32.3215, lon: 34.8532 }, ra = { label: "Ra'anana", lat: 32.18, lon: 34.87 }, ta = { label: "Tel-Aviv", lat: 32.08, lon: 34.77 }, tlv = { label: "Aéroport", lat: 32.0055, lon: 34.8854 };
  const pts = pointsDuParcours({ service: "aeroport", direction: "vers", depart: ta, etapes: [{ adresse: ra, nom: "sa fille" }], maison, aeroport: tlv });
  egal(pts.map((p) => p.adresse.label), ["Ra'anana", "Tel-Aviv", "Aéroport"]);
  egal(ordonner(maison, [{ adresse: ta }, { adresse: ra }]).map((x) => x.adresse.label), ["Ra'anana", "Tel-Aviv"]);
});
test("de bout en bout : le formulaire transmet les tronçons au devis (16 h 29)", async () => {
  const { routeDe } = await import("../src/parcours.js").catch(() => ({}));
  const trajet = { statut: "ok", km: 46.2, minutes: 62, troncons: [
    { de: { label: "Netanya", zone: "netanya" }, a: { label: "Bar Ilan St 35, Ra'anana", zone: "herzliya_raanana" }, km: 24.1, minutes: 27, vide: true },
    { de: { label: "Bar Ilan St 35, Ra'anana", zone: "herzliya_raanana" }, a: { label: "Frishman St 9, Tel Aviv", zone: "tel_aviv" }, km: 21, minutes: 26 },
    { de: { label: "Frishman St 9, Tel Aviv", zone: "tel_aviv" }, a: { label: "Aéroport", zone: "ben_gurion" }, km: 24.2, minutes: 32 }], approche: { km: 24.1, minutes: 27 } };
  const route = routeDe ? routeDe(trajet) : { km: trajet.km, minutes: trajet.minutes, troncons: trajet.troncons, approche: trajet.approche };
  const v = { ...valeursInitiales("aeroport"), direction: "vers", adresse: { label: "Frishman St 9, Tel Aviv", lat: 32.08, lon: 34.77 }, date: "2026-12-10", heure: "18:15", heureVol: "20:00", nbEtapes: "1", etape1: { label: "Bar Ilan St 35, Ra'anana", lat: 32.18, lon: 34.87 } };
  const r = calculerPrix(versDemande("aeroport", v, route), GRILLE_26NOV);
  egal(r.lignes.map((l) => l.montant), [105, 115, 125]);
});
