// CLUB PARTENAIRES (décision de Rebecca, 3 déc. 2026, 17 h 48)
import { section, test, egal, vrai } from "./outils.mjs";
import * as C from "../src/pricing/club.js";
import * as P from "../src/pricing/pros.js";

section("Club Partenaires");
const AUJ = "2026-12-10";
let n = 0;
const pro = (x) => P.normaliserDossier({ id: "p" + ++n, nomCommercial: "Pro " + n, categorie: "beaute", villes: "Netanya", statut: "accepte", actif: true, telephone: "05" + String(40000000 + n * 1111), creeLeMs: 1000 + n, ...x });
const parrain = pro({ id: "parrain1", nomCommercial: "Salon Lou", telephone: "0541112233", email: "lou@ex.com", osek: "123456789" });
const CODE = C.codeParrainage(parrain.id);

test("code : RS + 6 caractères, stable, sans ambiguïté, différent pour 2 000 dossiers", () => {
  vrai(/^RS[A-Z2-9]{6}$/.test(CODE));
  egal(C.codeParrainage("parrain1"), CODE);
  const codes = new Set(Array.from({ length: 2000 }, (_, i) => C.codeParrainage(P.nouvelIdPro() + i)));
  egal(codes.size, 2000);
});
test("lien et lecture du code dans l'adresse", () => {
  egal(C.lienParrainage(CODE), `https://rebeccaservices.com/#/pro?parrain=${CODE}`);
  egal(C.lireCodeAdresse(`#/pro?parrain=${CODE.toLowerCase()}`), CODE);
  egal(C.lireCodeAdresse("#/pro?parrain=ABC"), "");
  vrai(C.messagePartageClub("Salon Lou", CODE).includes(C.lienParrainage(CODE)));
});
test("le dossier garde le code du parrain (inscription) et refuse un code invalide", () => {
  egal(P.normaliserDossier({ id: "x", parrain: CODE.toLowerCase() }).parrain, CODE);
  egal(P.normaliserDossier({ id: "x", parrain: "toto" }).parrain, "");
  egal(P.candidatureVersDossier({ ...P.inscriptionVide(), nomCommercial: "Nouveau", parrain: CODE }).parrain, CODE);
  vrai(P.messageInscriptionWhatsApp({ ...P.inscriptionVide(), parrain: CODE }, []).includes(CODE));
});

const filleuls5 = Array.from({ length: 5 }, () => pro({ parrain: CODE }));
test("5 pros référencés gratuitement et validés = 7 jours de mise en avant (à valider par Rebecca)", () => {
  const a = C.analyserClub([parrain, ...filleuls5], {}, {}, AUJ);
  const r = a.recompenses.filter((x) => x.type === "miseEnAvant");
  egal(r.length, 1);
  egal([r[0].statut, r[0].jours, r[0].pret], ["en_attente", 7, true]);
  // 4 validés + 1 en examen : pas encore de palier
  const b = C.analyserClub([parrain, ...filleuls5.slice(0, 4), { ...filleuls5[4], statut: "en_examen" }], {}, {}, AUJ);
  egal(b.recompenses.length, 0);
});
const vitrine = pro({ parrain: CODE, formule: "vitrine", abonnement: { mensuel: 59, debut: "2026-12-01", actif: true, paiements: [] } });
test("formule payante : récompense seulement après encaissement effectif", () => {
  let a = C.analyserClub([parrain, vitrine], {}, {}, AUJ);
  let r = a.recompenses[0];
  egal([r.type, r.montant, r.statut, r.pret, r.attente], ["credit", 50, "en_attente", false, "en attente de l'encaissement"]);
  egal(C.validerRecompense({}, r, {}, AUJ).erreur, "La formule du filleul n'est pas encore encaissée.");
  const paye = { ...vitrine, abonnement: { ...vitrine.abonnement, paiements: [{ date: "2026-12-05", montant: 549, moyen: "Bit" }] } };
  a = C.analyserClub([parrain, P.normaliserDossier(paye)], {}, {}, AUJ);
  r = a.recompenses[0];
  vrai(r.pret);
  const v = C.validerRecompense({}, r, {}, AUJ);
  egal(v.erreur, "");
  egal(v.registre.recompenses[r.id].expireLe, "2027-12-10");
  const b = C.analyserClub([parrain, P.normaliserDossier(paye)], {}, v.registre, AUJ);
  egal(b.soldes[parrain.id], 50);
  egal(b.recompenses[0].statut, "validee");
});
test("barème : Business 100 ₪, Pack Pro 100 ₪ ; montants réglables", () => {
  const paie = { mensuel: 1, debut: "2026-12-01", actif: true, paiements: [{ date: "2026-12-02", montant: 10 }] };
  const d = [parrain, pro({ parrain: CODE, formule: "business", abonnement: paie }), pro({ parrain: CODE, formule: "packpro", abonnement: paie })];
  egal(C.analyserClub(d, {}, {}, AUJ).recompenses.map((x) => x.montant), [100, 100]);
  egal(C.analyserClub(d, { recompenses: { business: 120, packpro: 150, vitrine: 60 } }, {}, AUJ).recompenses.map((x) => x.montant), [120, 150]);
});
test("crédits : utilisés d'abord sur la récompense la plus ancienne, jamais plus que le solde, expirés après la validité", () => {
  const recs = [
    { id: "a", type: "credit", parrainId: "P", montant: 50, statut: "validee", valideeLe: "2026-01-01", expireLe: "2027-01-01" },
    { id: "b", type: "credit", parrainId: "P", montant: 100, statut: "validee", valideeLe: "2026-06-01", expireLe: "2027-06-01" },
  ];
  const c = C.calculerCredits(recs, [{ parrainId: "P", date: "2026-07-01", montant: 70 }], "2026-08-01");
  egal(c.soldes.P, 80);
  egal(c.recompenses.map((r) => r.statut + ":" + r.reste).join(" "), "utilisee:0 validee:80");
  egal(C.calculerCredits(recs, [], "2027-03-01").soldes.P, 100); // la première a expiré
  egal(C.utiliserCredit({}, "P", 90, "Abonnement", AUJ, 80).erreur, "Solde insuffisant (80 ₪ disponibles).");
  egal(C.utiliserCredit({}, "P", 30, "Espèces", AUJ, 80).erreur, "Choisis sur quoi le crédit est utilisé.");
  vrai(C.utiliserCredit({}, "P", 30, "Module", AUJ, 80).registre.utilisations.length === 1);
});
test("protections : autoparrainage, même téléphone / e-mail / osek, doublons, fiches de démo, code inconnu", () => {
  const auto = pro({ parrain: CODE, telephone: "+972 54-111-2233" });
  const memeOsek = pro({ parrain: CODE, osek: "123456789" });
  const original = pro({ telephone: "0529998877" });
  const doublon = pro({ parrain: CODE, telephone: "052-999-8877" });
  const demo = pro({ parrain: CODE, demo: true });
  const inconnu = pro({ parrain: "RSAAAAAA" });
  const lui = P.normaliserDossier({ ...parrain, parrain: CODE });
  const a = C.analyserClub([lui, auto, memeOsek, original, doublon, demo, inconnu], {}, {}, AUJ);
  const motifs = Object.fromEntries(a.alertes.map((x) => [x.filleulId, x.motif]));
  vrai(/^autoparrainage/.test(motifs[lui.id]));
  vrai(/autoparrainage/.test(motifs[auto.id]) && /autoparrainage/.test(motifs[memeOsek.id]));
  vrai(/doublon/.test(motifs[doublon.id]));
  egal(motifs[inconnu.id], "code inconnu");
  vrai(!(demo.id in motifs));
  egal(a.recompenses.length, 0);
});
test("mes activités Rebecca Services ne parrainent pas ; un parrain retiré non plus", () => {
  const rs = pro({ activiteRS: true });
  egal(C.analyserClub([rs, pro({ parrain: C.codeParrainage(rs.id) })], {}, {}, AUJ).alertes[0].motif, "code inconnu");
  const retire = { ...parrain, statut: "suspendu" };
  vrai(/parrain/.test(C.analyserClub([retire, ...filleuls5], {}, {}, AUJ).alertes[0].motif));
});
test("programme en pause : rien n'est prêt à valider ; ce qui est validé reste acquis", () => {
  const a = C.analyserClub([parrain, ...filleuls5], { actif: false }, {}, AUJ);
  vrai(a.recompenses.every((r) => !r.pret && r.attente === "programme en pause"));
});
test("mise en avant : validée puis activée à une date, reportée dans l'annuaire, puis expirée", () => {
  const a = C.analyserClub([parrain, ...filleuls5], {}, {}, AUJ);
  const r = a.recompenses[0];
  const v = C.validerRecompense({}, r, {}, AUJ).registre;
  egal(C.activerMiseEnAvant({}, r, "2026-12-12", AUJ).erreur, "Valide d'abord cette récompense.");
  const m = C.activerMiseEnAvant(v, r, "2026-12-12", AUJ);
  egal(m.au, "2026-12-18");
  egal(m.registre.recompenses[r.id].statut, "utilisee");
  const cats = [{ id: "beaute", nom: "Beauté", visible: true }];
  egal(P.fichePublique({ ...parrain, miseEnAvantJusqua: "2026-12-18" }, cats, "2026-12-15").avantJusqua, "2026-12-18");
  vrai(!("avantJusqua" in P.fichePublique({ ...parrain, miseEnAvantJusqua: "2026-12-18" }, cats, "2026-12-19")));
});
test("annulation (remboursement, doublon…) : motif obligatoire, impossible une fois utilisée", () => {
  const r = C.analyserClub([parrain, ...filleuls5], {}, {}, AUJ).recompenses[0];
  egal(C.annulerRecompense({}, r, "", AUJ).erreur, "Indique le motif (annulation, remboursement, doublon…).");
  const x = C.annulerRecompense({}, r, "remboursement", AUJ);
  egal(x.registre.recompenses[r.id].statut, "annulee");
  vrai(x.registre.journal[0].texte.includes("remboursement"));
});
test("tableau de bord du pro : code, lien, solde, filleuls anonymes tant qu'ils ne sont pas validés, historique", () => {
  const enCours = pro({ parrain: CODE, statut: "soumis", nomCommercial: "Secret" });
  const a = C.analyserClub([parrain, filleuls5[0], enCours], {}, {}, AUJ);
  const r = C.resumePro(a, parrain.id, AUJ);
  egal([r.code, r.solde, r.prochainPalier.valides, r.prochainPalier.sur], [CODE, 0, 1, 5]);
  vrai(r.filleuls.some((f) => f.nom === "Professionnel en cours de validation") && !JSON.stringify(r).includes("Secret"));
  vrai(!JSON.stringify(r).includes("0541112233")); // aucune donnée privée
  egal(C.nouvellesRecompenses({ recompenses: [{ id: "a", statut: "validee", valideeLe: AUJ }, { id: "b", statut: "en_attente" }] }, []).length, 1);
  egal(C.nouvellesRecompenses({ recompenses: [{ id: "a", statut: "validee", valideeLe: AUJ }] }, ["a"]).length, 0);
});
test("réglages de l'admin : vérifiés, conditions modifiables", () => {
  egal(C.validerReglagesClub({ palierNombre: "0", palierJours: "7", validiteMois: "12", recompenses: { vitrine: 50, business: 100, packpro: 100 }, conditionsTexte: "x" }).erreur, "Nombre de professionnels : de 1 à 100.");
  const v = C.validerReglagesClub({ actif: false, palierNombre: "3", palierJours: "10", validiteMois: "6", recompenses: { vitrine: "40", business: "90", packpro: "120" }, conditionsTexte: "Une\nDeux" });
  egal([v.reglages.actif, v.reglages.palierNombre, v.reglages.recompenses.packpro, v.reglages.conditions.length], [false, 3, 120, 2]);
  egal(C.lireReglagesClub({}).recompenses, { vitrine: 50, business: 100, packpro: 100 });
});
test("présentation commerciale : montants à jour, crédits non remboursables ni convertibles", () => {
  const p = C.presentationClub({ recompenses: { vitrine: 70 } });
  vrai(p.lignes.some((l) => /Vitrine/.test(l.libelle) && l.valeur === "70 ₪ de crédit"));
  vrai(p.conditions.some((c) => /ni remboursables ni convertibles en espèces/.test(c)));
});
