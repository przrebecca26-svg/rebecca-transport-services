// 4 déc. 2026 : statistiques des partenaires (provenance, agrégation, bilan, liens suivis)
import { section, test, egal, vrai } from "./outils.mjs";
import { sourceDepuis, evenement, typeDuLien, agregerStats, messageBilanPro, liensSuivis, pageDuSite, agregerSite, nomPage, hashSansSuivi } from "../src/pricing/statsPros.js";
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

// 6 déc. 2026 : tout le site, compté automatiquement
test("provenance reconnue toute seule dans les navigateurs d'Instagram, Facebook et TikTok", () => {
  egal(sourceDepuis({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit Mobile/15E148 Instagram 357.0.0" }), "insta");
  egal(sourceDepuis({ ua: "Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]" }), "facebook");
  egal(sourceDepuis({ ua: "Mozilla/5.0 (Linux; Android 14) musical_ly_2023" }), "tiktok");
  egal(sourceDepuis({ ua: "Mozilla/5.0 (iPhone) Safari/604.1" }), "direct");
  egal(sourceDepuis({ search: "?s=perso", ua: "Instagram 300" }), "perso"); // le lien suivi reste prioritaire
});
test("page du site, sans code privé, admin et aperçus exclus", () => {
  egal(pageDuSite({ pathname: "/", hash: "" }), "accueil");
  egal(pageDuSite({ hash: "#services" }), "accueil");
  egal(pageDuSite({ hash: "#/pros" }), "pros");
  egal(pageDuSite({ hash: "#/pros/abc123?s=insta" }), "pros");
  egal(pageDuSite({ hash: "#/rs/nails" }), "rs-nails");
  egal(pageDuSite({ hash: "#/signer/AbCdEf1234567890XyZ1" }), "signer");
  egal(pageDuSite({ pathname: "/p/beauty-lashes-by-lola" }), "p-beauty-lashes-by-lola");
  egal(pageDuSite({ hash: "#/p/caprice-de-star" }), "p-caprice-de-star");
  egal(pageDuSite({ hash: "#/admin/stats" }), null);
  egal(pageDuSite({ hash: "#/apercu/AbCdEf1234567890XyZ1" }), null);
  egal(nomPage("rs-nails"), "Nails Prestige"); egal(nomPage("p-lola"), "Vitrine /p/lola");
});
test("événements du site validés comme dans les règles v50", () => {
  vrai(!!evenement({ lieu: "site", ref: "site", type: "visite", source: "insta", jour: "2026-12-06" }));
  vrai(!!evenement({ lieu: "site", ref: "rs-nails", type: "page", source: "direct", jour: "2026-12-06" }));
  vrai(!!evenement({ lieu: "site", ref: "accueil", type: "whatsapp", source: "direct", jour: "2026-12-06" }));
  egal(evenement({ lieu: "vitrine", ref: "lola", type: "visite", source: "insta", jour: "2026-12-06" }), null);
  egal(evenement({ lieu: "autre", ref: "x1", type: "vue", source: "insta", jour: "2026-12-06" }), null);
});
test("résumé du site, et le site ne se mélange pas aux partenaires", () => {
  const evts = [
    { lieu: "site", ref: "site", type: "visite", source: "insta", jour: "2026-12-06" },
    { lieu: "site", ref: "site", type: "visite", source: "direct", jour: "2026-12-06" },
    { lieu: "site", ref: "accueil", type: "page", source: "insta", jour: "2026-12-06" },
    { lieu: "site", ref: "pros", type: "page", source: "insta", jour: "2026-12-06" },
    { lieu: "site", ref: "accueil", type: "page", source: "direct", jour: "2026-12-06" },
    { lieu: "site", ref: "accueil", type: "whatsapp", source: "direct", jour: "2026-12-06" },
    { lieu: "site", ref: "site", type: "visite", source: "insta", jour: "2026-11-01" },
    { lieu: "vitrine", ref: "lola", type: "vue", source: "insta", jour: "2026-12-06" },
  ];
  const r = agregerSite(evts, { du: "2026-12-01" });
  egal(r.visites, 2); egal(r.pagesVues, 3); egal(r.pages, { accueil: 2, pros: 1 }); egal(r.sources, { insta: 1, direct: 1 }); egal(r.clics, { whatsapp: 1 });
  const s = agregerStats(evts, { du: "2026-12-01" });
  egal(s.lignes.length, 1); egal(s.total.lieux, { vitrine: 1 });
});

test("liens suivis : le paramètre de suivi est retiré pour ouvrir la bonne page", () => {
  egal(hashSansSuivi("#/pro?s=whatsapp"), "#/pro");
  egal(hashSansSuivi("#/pros/abc123?s=insta"), "#/pros/abc123");
  egal(hashSansSuivi("#/pro?parrain=RS1234&s=insta"), "#/pro?parrain=RS1234");
  egal(hashSansSuivi("#/pro?parrain=RS1234"), "#/pro?parrain=RS1234");
  egal(hashSansSuivi("#/rs/nails?utm_source=ig&utm_medium=story"), "#/rs/nails");
  egal(hashSansSuivi("#/pros"), "#/pros");
  egal(sourceDepuis({ hash: "#/pro?s=whatsapp" }), "whatsapp");
});
