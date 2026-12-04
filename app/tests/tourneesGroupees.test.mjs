// TESTS : tournées groupées (4 déc. 2026, point 14)
import { test, egal, vrai, section } from "./outils.mjs";
import * as T from "../src/pricing/tourneesGroupees.js";

const NET = { label: "Herzl 10, Netanya, Israël", lat: 32.3215, lon: 34.8532 };
const BS1 = { label: "Rager 10, Beer Sheva, Israël", lat: 31.2518, lon: 34.7913 };
const BS2 = { label: "Ha-Atzmaut 5, Beer Sheva", lat: 31.2430, lon: 34.7980 };
const HAIFA = { label: "Herzl 1, Haïfa", lat: 32.8191, lon34: 0, lon: 34.9983 };
const liv = (id, arrivee, extra = {}) => ({ id, service: "livraison", statut: "en attente", nom: "Client " + id, prixEstime: 90, details: { recuperation: NET, livraison: arrivee, formuleLD: "economique" }, ...extra });
const D = [
  liv("a", BS1), liv("b", BS2, { statut: "acceptee", prixFinal: 100 }), liv("c", HAIFA),
  liv("x", BS1, { details: { recuperation: NET, livraison: BS1, formuleLD: "express" } }), // Express : jamais groupé
  { id: "p", service: "transport", statut: "en attente", details: { depart: NET, arrivee: BS1 } }, // personnes : non
  liv("t", BS1, { statut: "terminee" }),
];

test("ville d'arrivée lue dans l'adresse", () => {
  egal([T.villeDe(BS1), T.villeDe(BS2), T.villeDe({ label: "Israël" })], ["Beer Sheva", "Beer Sheva", ""]);
});
test("candidats : colis en attente ou acceptés, pas Express, pas de personnes, pas terminés, pas déjà en tournée", () => {
  egal(T.candidats(D).map((d) => d.id), ["a", "b", "c"]);
  const tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a"] });
  egal(T.candidats(D, [tr]).map((d) => d.id), ["b", "c"]);
  egal(T.candidats(D, [{ ...tr, statut: "terminee" }]).map((d) => d.id), ["a", "b", "c"]);
});
test("regroupement par secteur, le plus rempli d'abord", () => {
  const g = T.grouperParSecteur(T.candidats(D));
  egal(g.map((x) => [x.secteur, x.demandes.length, x.recettes]), [["Beer Sheva", 2, 190], ["Haïfa", 1, 90]]);
});
test("plan : ordre, km aller-retour depuis Netanya, coût, recettes, gain par heure, seuil", () => {
  const tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a", "b"] });
  const p = T.planTournee(tr, D);
  egal(p.colis, 2);
  egal(p.ordre.map((a) => a.sorte), ["deposer", "deposer"]); // départ de Netanya : pas d'arrêt « prendre »
  vrai(p.kmTotal > 250 && p.kmTotal < 350, "≈ 2 × 150 km par la route");
  egal(p.cout, Math.round(p.kmTotal * 1.3));
  egal(p.recettes, 190);
  egal(p.rentable, false); // 2 colis ne paient pas l'aller-retour
  vrai(p.manque > 0);
  const avecSeuil = T.planTournee({ ...tr, seuilMinimum: 150 }, D);
  egal([avecSeuil.seuil, avecSeuil.rentable], [150, true]);
});
test("validation manuelle : refus si vide ou sans date ; confirmation demandée si pas rentable ; jamais automatique", () => {
  const vide = T.nouvelleTournee({ id: "t0", secteur: "X", date: "2026-12-08" });
  vrai(T.validerTournee(vide, T.planTournee(vide, D)).erreur);
  const tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a", "b"] });
  const p = T.planTournee(tr, D);
  vrai(T.validerTournee({ ...tr, date: "" }, p).erreur);
  vrai(T.validerTournee(tr, p).aConfirmer.includes("pas encore rentable"));
  const v = T.validerTournee(tr, p, { forcer: true, maintenant: "2026-12-04T10:00" });
  egal([v.tournee.statut, v.tournee.validationForcee], ["validee", true]);
});
test("statuts : en route, colis livré / non livré (motif obligatoire) / à repasser, puis terminée seulement quand tout est noté", () => {
  let tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a", "b"] });
  tr = T.validerTournee(tr, T.planTournee(tr, D), { forcer: true }).tournee;
  vrai(T.changerEtatColis(tr, "a", "livre").erreur, "pas avant le départ");
  tr = T.changerStatut(tr, "en_cours").tournee;
  tr = T.changerEtatColis(tr, "a", "livre", { jour: "2026-12-08" }).tournee;
  vrai(T.changerEtatColis(tr, "b", "non_livre").erreur, "motif obligatoire");
  vrai(T.changerStatut(tr, "terminee").erreur, "b encore prévu");
  tr = T.changerEtatColis(tr, "b", "non_livre", { motif: "Absent" }).tournee;
  tr = T.changerStatut(tr, "terminee", "2026-12-08T18:00").tournee;
  egal(tr.statut, "terminee");
  const b = T.bilanTournee(tr, D);
  egal([b.parEtat.livre, b.parEtat.non_livre, b.recettesLivrees, b.recettesPrevues], [1, 1, 90, 190]);
  egal(b.gain, 90 - b.cout);
});
test("bascule en Express : le colis sort du calcul de la tournée et du suivi « tournée » du client", () => {
  let tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a", "b"] });
  tr = T.changerEtatColis(tr, "b", "express").tournee;
  egal(T.planTournee(tr, D).recettes, 90);
  egal(T.infoClient(tr, "b"), null);
  egal(T.candidats(D, [tr]).map((d) => d.id).includes("b"), true);
});
test("ajouter / retirer un colis seulement avant le départ ; suivi et messages pour le client", () => {
  let tr = T.nouvelleTournee({ id: "t1", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a"] });
  tr = T.ajouterColis(tr, "b").tournee;
  vrai(T.ajouterColis(tr, "b").erreur);
  egal(T.retirerColis(tr, "b").tournee.colis.length, 1);
  const info = T.infoClient(tr, "a");
  egal(info, { id: "t1", secteur: "Beer Sheva", date: "2026-12-08", statut: "preparation", etat: "prevu" });
  vrai(T.texteClient(info).includes("prochaine tournée groupée vers Beer Sheva"));
  vrai(T.texteClient({ ...info, statut: "validee" }).includes("08/12/2026"));
  vrai(T.messageClient("depart", D[0], tr).includes("08/12/2026"));
  vrai(!/₪/.test(T.messageClient("inscrit", D[0], tr)), "pas de prix dans les messages");
});
test("lecture sûre des tournées enregistrées", () => {
  egal(T.lireTournees("pas du json"), []);
  const l = T.lireTournees(JSON.stringify([{ id: "t1", statut: "nimporte", colis: [{ demandeId: "a", etat: "??" }, { x: 1 }], seuilMinimum: "" }]));
  egal([l[0].statut, l[0].colis.length, l[0].colis[0].etat, l[0].seuilMinimum], ["preparation", 1, "prevu", null]);
});
test("après une tournée terminée : le colis livré ne revient pas, les colis non livrés / à repasser redeviennent disponibles", () => {
  const tr = { ...T.nouvelleTournee({ id: "t9", secteur: "Beer Sheva", date: "2026-12-08", demandeIds: ["a", "b"] }), statut: "terminee", colis: [{ demandeId: "a", etat: "livre" }, { demandeId: "b", etat: "a_repasser" }] };
  egal(T.candidats(D, [T.normaliserTournee(tr)]).map((d) => d.id), ["b", "c"]);
});

import { vitrinesDe, ajouterAuPlan } from "../netlify/functions/sitemap.mjs";
test("plan du site : les vitrines publiées s'ajoutent au plan fixe, sans doublon ni adresse étrangère", () => {
  const annuaire = [{ siteDigital: "https://rebeccaservices.com/p/mode-et-tendances26" }, { siteDigital: "" }, { siteDigital: "https://ailleurs.com/p/x" }, { siteDigital: "https://rebeccaservices.com/p/mode-et-tendances26" }, { siteDigital: "https://rebeccaservices.com/p/<script>" }];
  egal(vitrinesDe(annuaire), ["https://rebeccaservices.com/p/mode-et-tendances26"]);
  const base = '<?xml version="1.0"?>\n<urlset>\n  <url><loc>https://rebeccaservices.com/</loc></url>\n</urlset>';
  const plan = ajouterAuPlan(base, vitrinesDe(annuaire), "2026-12-04");
  egal(plan.includes("<loc>https://rebeccaservices.com/p/mode-et-tendances26</loc><lastmod>2026-12-04</lastmod>"), true);
  egal(ajouterAuPlan(plan, vitrinesDe(annuaire), "2026-12-05"), plan);
});

section("Suivi de colis par lien (4 déc. 2026)");
{
  const G = await import("../src/pricing/tourneesGroupees.js");
  test("code secret de 20 caractères, lu dans le lien", () => {
    const c = G.codeSuivi(); egal(c.length, 20); egal(G.lireLienColis(`#/colis/${c}`), c);
    egal(G.lireLienColis("#/colis/court"), "");
    egal(G.lienSuiviColis(c, "https://x.com"), `https://x.com/#/colis/${c}`);
  });
  test("fiche publique : prénom, secteur, date, étape seulement", () => {
    const f = G.ficheSuiviPublique({ secteur: "Tel-Aviv", date: "2026-12-10", statut: "validee", etat: "prevu" }, { nom: "Naomie Cohen", adresse: "rue X", telephone: "054" });
    egal(Object.keys(f).sort(), ["date", "etape", "prenom", "secteur", "texte"]);
    egal(f.prenom, "Naomie"); egal(f.etape, 1);
    egal(G.etapeSuivi({ etat: "livre" }), 3); egal(G.ficheSuiviPublique(null, {}), null);
  });
  test("message au client avec le lien de suivi", () => {
    vrai(G.messageClient("depart", { nom: "Naomie" }, { secteur: "Haïfa", date: "2026-12-10" }, "https://x.com/#/colis/AAA").includes("Suivre votre colis à tout moment : https://x.com/#/colis/AAA"));
    vrai(!G.messageClient("depart", { nom: "Naomie" }, { secteur: "Haïfa", date: "2026-12-10" }).includes("Suivre"));
  });
}
