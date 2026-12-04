// 4 déc. 2026 : statistiques des partenaires (provenance, agrégation, bilan, liens suivis)
import { section, test, egal, vrai } from "./outils.mjs";
import { sourceDepuis, evenement, typeDuLien, agregerStats, messageBilanPro, liensSuivis } from "../src/pricing/statsPros.js";
section("Statistiques des partenaires");
test("provenance : paramètre d'abord, sinon le site d'origine", () => {
  egal(sourceDepuis({ search: "?s=insta" }), "insta");
  egal(sourceDepuis({ search: "?utm_source=ig" }), "insta");
  egal(sourceDepuis({ search: "?s=perso", referrer: "https://l.instagram.com/" }), "perso");
  egal(sourceDepuis({ referrer: "https://l.facebook.com/l.php" }), "facebook");
  egal(sourceDepuis({ referrer: "https://www.google.com/" }), "google");
  egal(sourceDepuis({ hash: "#/pros/x?s=qr" }), "qr");
  egal(sourceDepuis({}), "direct");
  egal(sourceDepuis({ search: "?s=bidon" }), "direct");
});
test("événement validé comme dans les règles", () => {
  vrai(!!evenement({ lieu: "vitrine", ref: "lola", type: "vue", source: "insta", jour: "2026-12-04" }));
  egal(evenement({ lieu: "vitrine", ref: "../x", type: "vue", source: "insta", jour: "2026-12-04" }), null);
  egal(evenement({ lieu: "vitrine", ref: "lola", type: "vue", source: "zz", jour: "2026-12-04" }).source, "direct");
});
test("type du lien touché dans une vitrine", () => {
  egal(typeDuLien("https://wa.me/972547?text=Bonjour"), "whatsapp");
  egal(typeDuLien("https://wa.me/972547?text=" + encodeURIComponent("Bonjour, je souhaite prendre rendez-vous.")), "rdv");
  egal(typeDuLien("tel:+972547"), "appel");
  egal(typeDuLien("https://waze.com/ul?q=x"), "itineraire");
  egal(typeDuLien("https://www.instagram.com/lola"), "reseaux");
  egal(typeDuLien("#pv-galerie"), "");
});
test("agrégation par partenaire (vitrine rattachée par son adresse)", () => {
  const evts = [
    { lieu: "vitrine", ref: "lola", type: "vue", source: "insta", jour: "2026-12-04" },
    { lieu: "vitrine", ref: "lola", type: "whatsapp", source: "insta", jour: "2026-12-04" },
    { lieu: "annuaire", ref: "p1", type: "vue", source: "direct", jour: "2026-12-05" },
    { lieu: "annuaire", ref: "p2", type: "vue", source: "perso", jour: "2026-11-30" },
  ];
  const s = agregerStats(evts, { adresses: { lola: "p1" }, dossiers: [{ id: "p1", categorie: "beaute" }], du: "2026-12-01" });
  egal(s.lignes.length, 1); egal(s.lignes[0].vues, 2); egal(s.lignes[0].clics, 1); egal(s.lignes[0].meilleureSource, "insta");
  egal(s.parCategorie.beaute.total, 3); egal(s.total.lieux, { vitrine: 2, annuaire: 1 });
  const m = messageBilanPro({ prenom: "Lola", nomCommercial: "Beauty Lashes", ligne: s.lignes[0], periode: "ce mois-ci", avis: 2 });
  vrai(m.includes("👁 Vues : 2") && m.includes("Clics WhatsApp : 1") && m.includes("Instagram : 2") && m.includes("⭐ Avis affichés : 2"), m);
});
test("liens suivis", () => {
  const l = liensSuivis({ adresseVitrine: "lola", proId: "p1" });
  egal(l[0].vitrine, "https://rebeccaservices.com/p/lola?s=insta"); egal(l[0].annuaire, "https://rebeccaservices.com/?s=insta#/pros/p1");
});
