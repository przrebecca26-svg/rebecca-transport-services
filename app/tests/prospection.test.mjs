// TESTS DE LA PROSPECTION COMMERCIALE (reconstruction du 3 dec. 2026)
import { test, egal, vrai, section } from "./outils.mjs";
import * as Q from "../src/pricing/prospection.js";
import { normaliserDossier } from "../src/pricing/pros.js";

section("Prospection commerciale");
const base = (x = {}) => Q.normaliserProspect({ id: "q1", nom: "Ongles de Lou", contact: "Lou", telephone: "0541234567", ...x });

test("fiche : lecture tolérante, statut et source inconnus ramenés à une valeur sûre", () => {
  const p = Q.normaliserProspect({ id: "q1", nom: "X", statut: "bidon", source: "bidon", montant: "abc", interets: ["vitrine", "pirate"] });
  egal(p.statut, "a_contacter"); egal(p.source, "autre"); egal(p.montant, null); egal(p.interets.join(), "vitrine");
});
test("fiche : erreurs (nom, téléphone, motif si perdu, date si rendez-vous)", () => {
  vrai(Q.erreursProspect({ nom: "", contact: "" }).nom);
  vrai(Q.erreursProspect({ nom: "A", telephone: "054" }).telephone);
  vrai(Q.erreursProspect({ nom: "A", statut: "perdu" }).motifPerdu);
  vrai(Q.erreursProspect({ nom: "A", statut: "rdv", rdv: {} }).rdv);
  egal(Object.keys(Q.erreursProspect(base())).length, 0);
});
test("échange : le premier contact fixe le départ des relances et passe à « Contacté »", () => {
  let p = Q.ajouterEchange(base(), { date: "2026-12-02", type: "note", texte: "repéré" });
  egal(p.premierContact, ""); egal(p.statut, "a_contacter");
  p = Q.ajouterEchange(p, { date: "2026-12-02", type: "whatsapp", texte: "premier message" });
  egal(p.premierContact, "2026-12-02"); egal(p.statut, "contacte"); egal(p.echanges.length, 2);
});
test("relances J+3 et J+10, décalées après Chabbat (sam. 5 et sam. 12 déc. 2026)", () => {
  const p = Q.ajouterEchange(base(), { date: "2026-12-02", type: "appel", texte: "" });
  const r = Q.relancesPrevues(p);
  egal(r[0].date, "2026-12-06"); vrai(r[0].decalee);
  egal(r[1].date, "2026-12-13"); vrai(r[1].decalee);
});
test("relances : un jour normal n'est pas décalé", () => {
  const p = Q.ajouterEchange(base(), { date: "2026-12-07", type: "appel", texte: "" });
  const r = Q.relancesPrevues(p);
  egal(r[0].date, "2026-12-10"); vrai(!r[0].decalee); egal(r[1].date, "2026-12-17");
});
test("prochaine relance : à faire, en retard, puis la 2e, puis plus rien", () => {
  let p = Q.ajouterEchange(base(), { date: "2026-12-07", type: "appel", texte: "" });
  egal(Q.prochaineRelance(p, "2026-12-09").rang, 1);
  vrai(!Q.prochaineRelance(p, "2026-12-09").aFaire);
  vrai(Q.prochaineRelance(p, "2026-12-10").aujourdhui);
  vrai(Q.prochaineRelance(p, "2026-12-12").enRetard);
  p = Q.ajouterEchange(p, { date: "2026-12-12", type: "relance", texte: "" });
  egal(Q.prochaineRelance(p, "2026-12-12").rang, 2);
  p = Q.ajouterEchange(p, { date: "2026-12-17", type: "relance", texte: "" });
  egal(Q.prochaineRelance(p, "2026-12-20"), null);
});
test("pas de relance pour un prospect signé, perdu ou avec un rendez-vous à venir", () => {
  const p = Q.ajouterEchange(base(), { date: "2026-12-07", type: "appel", texte: "" });
  egal(Q.prochaineRelance({ ...p, statut: "signe" }, "2026-12-12"), null);
  egal(Q.prochaineRelance({ ...p, statut: "perdu" }, "2026-12-12"), null);
  egal(Q.prochaineRelance({ ...p, statut: "rdv", rdv: { date: "2026-12-15", heure: "10:00", lieu: "" } }, "2026-12-12"), null);
  vrai(Q.prochaineRelance({ ...p, statut: "rdv", rdv: { date: "2026-12-11", heure: "10:00", lieu: "" } }, "2026-12-12"));
});
test("relances à faire : triées, les plus anciennes d'abord", () => {
  const a = Q.ajouterEchange(base({ id: "a" }), { date: "2026-12-07", type: "appel", texte: "" });
  const b = Q.ajouterEchange(base({ id: "b" }), { date: "2026-12-01", type: "appel", texte: "" });
  const l = Q.relancesAFaire([a, b], "2026-12-10");
  egal(l.map((x) => x.p.id).join(), "b,a");
});
test("messages WhatsApp : aucun prix, formule nommée, 2e relance différente", () => {
  const p = base({ formuleProposee: "vitrine", montant: 350 });
  const m1 = Q.messageRelance(p, 1), m2 = Q.messageRelance(p, 2);
  vrai(m1.includes("Vitrine")); vrai(m1 !== m2); vrai(!/₪|350/.test(m1 + m2));
  const mi = Q.messageInscrit(base({ interets: ["agenda"] }));
  vrai(mi.includes("agenda")); vrai(!/₪/.test(mi));
});
test("inscrits gratuits : Référencement seulement, sans refusés ni suspendus, prospect relié", () => {
  const ds = [
    normaliserDossier({ id: "p1", nomCommercial: "A", formule: "referencement", statut: "accepte", interets: ["vitrine", "agenda"] }),
    normaliserDossier({ id: "p2", nomCommercial: "B", formule: "vitrine", statut: "accepte" }),
    normaliserDossier({ id: "p3", nomCommercial: "C", formule: "referencement", statut: "refuse" }),
    normaliserDossier({ id: "p4", nomCommercial: "D", formule: "referencement", statut: "soumis" }),
  ];
  const l = Q.inscritsGratuits(ds, [base({ proId: "p4" })]);
  egal(l.map((x) => x.dossier.id).join(), "p1,p4");
  egal(l[1].prospect.id, "q1");
});
test("prospect depuis un inscrit : rien à ressaisir", () => {
  const d = normaliserDossier({ id: "p1", nomCommercial: "Ongles de Lou", prenom: "Lou", whatsapp: "0541234567", categorie: "beaute", metier: "Prothésiste", villes: "Netanya", interets: ["agenda"] });
  const p = Q.prospectDepuisInscrit(d, 5);
  egal([p.nom, p.contact, p.telephone, p.activite, p.metier, p.ville, p.source, p.proId, p.interets.join()].join("|"), "Ongles de Lou|Lou|0541234567|beaute|Prothésiste|Netanya|inscrit|p1|agenda");
});
test("conversion : seulement si signé, sans fiche existante ; dossier Brouillon jamais publié", () => {
  egal(Q.conversionPossible(base()).possible, false);
  egal(Q.conversionPossible(base({ statut: "signe", proId: "p1" })).possible, false);
  egal(Q.conversionPossible(base({ statut: "signe", dossierCree: "p9" })).possible, false);
  const p = base({ statut: "signe", formuleProposee: "business", activite: "beaute", metier: "Ongles", ville: "Netanya", offre: "création offerte" });
  vrai(Q.conversionPossible(p).possible);
  const d = Q.dossierDepuisProspect(p, 9);
  egal([d.statut, d.actif, d.formule, d.nomCommercial, d.whatsapp, d.categorie].join("|"), "brouillon|false|business|Ongles de Lou|0541234567|beaute");
  vrai(d.notePrivee.includes("création offerte")); vrai(d.id.length > 3);
});
test("statistiques : statuts, taux de signature, relances, rendez-vous, montant signé", () => {
  const l = [
    base({ id: "1", statut: "signe", signeLe: "2026-12-03", formuleProposee: "vitrine", montant: 100 }),
    base({ id: "2", statut: "perdu", motifPerdu: "pas le moment" }),
    Q.ajouterEchange(base({ id: "3" }), { date: "2026-12-01", type: "appel", texte: "" }),
    base({ id: "4", statut: "rdv", rdv: { date: "2026-12-20", heure: "10:00", lieu: "" } }),
  ];
  const s = Q.statsProspection(l, "2026-12-10");
  egal(s.total, 4); egal(s.enCours, 2); egal(s.tauxSignature, 50); egal(s.signesCeMois, 1);
  egal(s.relancesAFaire, 1); egal(s.relancesEnRetard, 1); egal(s.rdvAVenir, 1); egal(s.montantSigne, 100);
  egal(s.signesFormule.vitrine, 1);
});
test("filtres : ouverts, source, recherche sans accents", () => {
  const l = [base({ id: "1", nom: "Pâtisserie Éden", statut: "signe" }), base({ id: "2", nom: "Garage", source: "inscrit" })];
  egal(Q.filtrerProspects(l, { statut: "ouverts" }).length, 1);
  egal(Q.filtrerProspects(l, { source: "inscrit" })[0].id, "2");
  egal(Q.filtrerProspects(l, { texte: "eden" })[0].id, "1");
});
test("lecture Firestore : document cassé ignoré", () => {
  const l = Q.lireProspects([{ id: "a", json: JSON.stringify({ nom: "A" }) }, { id: "b", json: "{cassé" }]);
  egal(l.length, 1); egal(l[0].id, "a");
});
test("notification du matin : relances à faire et rendez-vous du jour", () => {
  const a = Q.ajouterEchange(base({ id: "a" }), { date: "2026-12-01", type: "appel", texte: "" });
  const b = base({ id: "b", nom: "Garage Avi", statut: "rdv", rdv: { date: "2026-12-10", heure: "14:00", lieu: "" } });
  const l = Q.ligneMatinProspection([a, b], "2026-12-10");
  vrai(l.includes("1 relance de prospection à faire (dont 1 en retard)")); vrai(l.includes("14:00 : rendez-vous avec Garage Avi"));
  egal(Q.ligneMatinProspection([], "2026-12-10"), "");
});

test("parcours complet d'un professionnel : étapes et prochaine action jusqu'à la fiche en ligne", () => {
  let p = base();
  let e = Q.etapesProspect(p); egal([e.faites, e.total, e.prochaine.v], [0, 6, "contact"]);
  p = Q.ajouterEchange(p, { date: "2026-12-04", type: "whatsapp", texte: "1er message" });
  egal(Q.etapesProspect(p).prochaine.v, "proposition");
  p = { ...p, statut: "proposition" }; egal(Q.etapesProspect(p).prochaine.v, "contrat"); // le rendez-vous est facultatif
  p = { ...p, statut: "signe" }; egal(Q.etapesProspect(p).prochaine.v, "partenaire");
  const d = Q.dossierDepuisProspect(p); p = { ...p, dossierCree: d.id };
  e = Q.etapesProspect(p, { fiche: d }); egal(e.prochaine.v, "en_ligne");
  e = Q.etapesProspect(p, { fiche: { ...d, statut: "accepte" } }); egal([e.prochaine, e.faites], [null, 5]);
  egal(Q.etapesProspect({ ...p, statut: "perdu" }).perdu, true);
  vrai(Q.lienContratProspect(p).lien.endsWith("#/pro"));
});
test("parcours d'un restaurant : contrat signé en ligne reconnu par le téléphone, puis validé", () => {
  const p = base({ nom: "Pizza Roma", activite: "restaurants", telephone: "054-111-2233", statut: "proposition" });
  const contrats = [{ id: "c1", nom: "Autre", telephone: "0500000000" }, { id: "c2", nom: "PIZZA ROMA", telephone: "09-9999999", portable: "0541112233", statut: "signe" }];
  const c = Q.contratRestoDuProspect(p, contrats); egal(c.id, "c2");
  let e = Q.etapesProspect(p, { contrat: c }); egal([e.signerAuto, e.prochaine.v], [true, "partenaire"]);
  e = Q.etapesProspect({ ...p, statut: "signe" }, { contrat: { ...c, statut: "valide" } }); egal([e.prochaine, e.total, e.signerAuto], [null, 5, false]);
  egal(Q.contratRestoDuProspect({ ...p, activite: "beaute" }, contrats), null);
  vrai(Q.lienContratProspect(p).lien.endsWith("#/restaurant-partenaire"));
});

section("Nouveau contact : envoi rapide (4 déc. 2026)");
test("comptes réseaux nettoyés", () => {
  egal(Q.compteReseau("@nails.lola"), "nails.lola");
  egal(Q.compteReseau("https://www.instagram.com/nails.lola/?hl=fr"), "nails.lola");
  egal(Q.compteReseau("pas un compte !"), "");
});
test("liens de conversation privée", () => {
  vrai(Q.lienConversation("whatsapp", { telephone: "054-123 4567" }, "Bonjour").startsWith("https://wa.me/972541234567?text=Bonjour"));
  egal(Q.lienConversation("instagram", { instagram: "@lola" }), "https://ig.me/m/lola");
  egal(Q.lienConversation("facebook", { facebook: "facebook.com/MaPage" }), "https://m.me/MaPage");
  egal(Q.lienConversation("whatsapp", { telephone: "" }, "x"), "");
});
test("messages sans prix, avec lien et prénom", () => {
  for (const m of Q.MESSAGES_PRESENTATION) {
    const t = Q.messagePresentation(m.v, { prenom: "Lola", entreprise: "Lashes" });
    vrai(!/₪|\d+\s?shekel/i.test(t), m.v + " : prix interdit");
    vrai(t.includes("Bonjour Lola"), m.v);
    if (m.v !== "libre") vrai(t.includes("https://rebeccaservices.com"), m.v + " : lien");
  }
  vrai(Q.messagePresentation("site").startsWith("Bonjour, c'est Rebecca"));
});
test("prospect créé après l'envoi : contacté, relances, échange noté", () => {
  const p = Q.prospectApresEnvoi(null, { prenom: "Lola", telephone: "0541234567", instagram: "@lola", source: "whatsapp", par: "rebecca", parNom: "Rebecca" }, "instagram", "pros", "2026-12-04");
  egal(p.statut, "contacte"); egal(p.premierContact, "2026-12-04"); egal(p.instagram, "lola"); egal(p.contact, "Lola");
  egal(p.echanges[0].type, "instagram");
  vrai(Q.relancesPrevues(p).length === 2);
});
test("prospect déjà connu retrouvé (numéro au format international, compte)", () => {
  const l = [Q.normaliserProspect({ id: "q1", nom: "X", telephone: "054 123 4567" }), Q.normaliserProspect({ id: "q2", nom: "Y", instagram: "Lola" })];
  egal(Q.prospectConnu(l, { telephone: "+972541234567" }).id, "q1");
  egal(Q.prospectConnu(l, { instagram: "@lola" }).id, "q2");
  egal(Q.prospectConnu(l, { telephone: "0500000000" }), null);
  const suite = Q.prospectApresEnvoi(l[0], { prenom: "Z", telephone: "0541234567" }, "whatsapp", "site", "2026-12-04");
  egal(suite.id, "q1"); egal(suite.nom, "X");
});
