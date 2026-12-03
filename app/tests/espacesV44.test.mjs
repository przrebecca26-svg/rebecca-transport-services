// Décisions de Rebecca du 3 déc. 2026, 19 h 03 : espace pro autonome, agenda payant, équipe commerciale (Jérémy)
import { section, test, egal, vrai } from "./outils.mjs";
import * as P from "../src/pricing/pros.js";
import * as G from "../src/pricing/pagesPro.js";
import * as E from "../src/pricing/espaceEquipe.js";
import * as Q from "../src/pricing/prospection.js";

section("Espaces v44");
const d = (x) => P.normaliserDossier({ id: "p1", nomCommercial: "Salon", statut: "accepte", actif: true, ...x });
const page = { id: "pg1", adresse: "salon", statut: "publiee", proId: "p1" };
test("agenda payant : Pack Pro ou Business + module agenda ; jamais Vitrine ni Référencement", () => {
  egal(["referencement", "vitrine", "business", "packpro"].map((f) => P.droitsEspacePro(d({ formule: f })).agenda), [false, false, false, true]);
  egal(P.droitsEspacePro(d({ formule: "business", modules: ["agenda"] })).agenda, true);
  egal(P.droitsEspacePro(d({ formule: "packpro", statut: "suspendu" })).agenda, false);
  egal(P.droitsEspacePro(d({ formule: "packpro", demo: true })).agenda, false);
});
test("gestion de la vitrine : Business, page en ligne ; catalogue avec le module", () => {
  const b = P.droitsEspacePro(d({ formule: "business", modules: ["catalogue"] }), page);
  egal([b.edition, b.catalogue, b.adresse, b.pageId], [true, true, "salon", "pg1"]);
  egal(P.droitsEspacePro(d({ formule: "business" }), { ...page, statut: "en_creation" }).edition, false);
  egal(P.droitsEspacePro(d({ formule: "vitrine" }), page).edition, false);
  // Pack Pro : édition autonome aussi (décision du 4 déc.)
  egal([P.droitsEspacePro(d({ formule: "packpro" }), page).edition, P.droitsEspacePro(d({ formule: "packpro" }), page).catalogue], [true, false]);
  vrai(P.memesDroits(b, P.droitsEspacePro(d({ formule: "business", modules: ["catalogue"] }), page)));
});
test("le pro ne modifie que ses champs : jamais formule, sections, modèle, tarif, contrats, notes ni adresse", () => {
  const admin = G.normaliserPage({ ...G.pageVide({ id: "p1", nomCommercial: "Salon" }), adresse: "salon", notePrivee: "secret", sections: [{ id: "presentation", actif: true }], tarif: { creation: 490 } });
  const forge = { presentation: "Nouveau texte du pro", formule: "packpro", sections: [{ id: "reservation", actif: true }], notePrivee: "piraté", adresse: "autre", tarif: { creation: 0 }, modele: "x", produits: [{ nom: "Coupe", prix: "100 ₪", disponible: false }] };
  const p = G.appliquerEditionPro(admin, forge);
  egal([p.presentation, p.notePrivee, p.adresse, p.tarif.creation, p.modele, JSON.stringify(p.sections)], ["Nouveau texte du pro", "secret", "salon", 490, admin.modele, JSON.stringify(admin.sections)]);
  egal(p.produits[0].disponible, false);
  egal(Object.keys(G.lireEdition(JSON.stringify(forge))).sort(), ["presentation", "produits"]);
});
test("page publique : la formule enregistrée par Rebecca fait foi (sections et photos)", () => {
  const pub = { statut: "publiee", sections: ["presentation", "galerie", "reservation"], logo: "phabcdefghijkl", galerie: [{ photo: "phabcdefghijkl" }], produits: [{ nom: "a", photo: "phabcdefghijkl" }] };
  const f = G.filtrerAvecDroits(pub, { formule: "referencement", modules: [], photos: false });
  egal([f.sections.includes("reservation"), f.sections.includes("galerie"), f.logo, f.galerie.length, f.produits[0].photo], [false, false, "", 0, ""]);
  egal(G.filtrerAvecDroits(pub, null), pub);
  vrai(G.filtrerAvecDroits(pub, { formule: "business", modules: ["agenda"], photos: true }).sections.includes("reservation"));
});
test("publication par le pro : les réglages de Rebecca restent, 5 versions gardées pour revenir en arrière", () => {
  const pub = { statut: "publiee", nom: "Salon", modele: "boutique", sections: ["presentation"], formule: "business", presentation: "Ancien" };
  const n = G.publiqueApresEditionPro(pub, { presentation: "Nouveau", sections: ["reservation"] }, 5);
  egal([n.presentation, n.modele, JSON.stringify(n.sections), n.formule, n.majParLeProLeMs], ["Nouveau", "boutique", '["presentation"]', "business", 5]);
  let v = [];
  for (let i = 0; i < 8; i++) v = G.versionsApres(v, `v${i}`);
  egal(v, ["v7", "v6", "v5", "v4", "v3"]);
});
test("équipe : droits commerciaux réglés par Rebecca ; rubriques transport conservées", () => {
  egal(E.lireCommercial({ prospectionEcriture: true }), { annuaire: false, supports: false, prospection: true, prospectionEcriture: true });
  const base = E.rubriquesPour("equipe", { commercial: {} });
  vrai(base.includes("demandes") && base.includes("agenda") && !base.includes("supports"));
  const tout = E.rubriquesPour("equipe", { commercial: { annuaire: true, supports: true, prospection: true } });
  vrai(["offres", "supports", "prospection", "demandes", "devis"].every((r) => tout.includes(r)) && !tout.includes("finances") && !tout.includes("equipe"));
  egal(E.validerFiche({ nom: "Jérémy", plafond: 120000, activites: ["coursier"], services: ["livraison"], commercial: { supports: true, pirate: true } }).fiche.commercial, { annuaire: false, supports: true, prospection: false, prospectionEcriture: false });
});
test("vue commerciale de l'annuaire : coordonnées, jamais osek, justificatifs, note privée ni journal", () => {
  const v = P.vueCommerciale([d({ osek: "123456789", notePrivee: "secret", telephone: "0541112233", journal: [{ leMs: 1, texte: "x" }] }), d({ id: "p2", demo: true })]);
  egal(v.length, 1);
  const t = JSON.stringify(v);
  vrai(t.includes("0541112233") && !t.includes("123456789") && !t.includes("secret") && !t.includes("journal") && !t.includes("justificatifs"));
});
test("prospection à deux : auteur gardé, alerte « déjà connu » (téléphone, e-mail, nom + ville)", () => {
  const a = Q.normaliserProspect({ id: "a", nom: "Pizza Roma", ville: "Netanya", telephone: "054-111-2233", par: "uidJ", parNom: "Jérémy" });
  egal([a.par, a.parNom], ["uidJ", "Jérémy"]);
  egal(Q.normaliserProspect({ id: "b" }).parNom, "Rebecca");
  egal(Q.doublonsProspect({ id: "c", telephone: "+972541112233" }, [a], [])[0].par, "Jérémy");
  egal(Q.doublonsProspect({ id: "c", nom: "pizza  roma", ville: "Netanya" }, [a], []).length, 1);
  egal(Q.doublonsProspect({ id: "c", nom: "Salon", telephone: "0529999999" }, [a], [{ id: "p9", nomCommercial: "Autre", telephone: "052-999-9999" }])[0].type, "pro");
  egal(Q.filtrerParAuteur([a, Q.normaliserProspect({ id: "b" })], "rebecca").map((x) => x.id), ["b"]);
});
