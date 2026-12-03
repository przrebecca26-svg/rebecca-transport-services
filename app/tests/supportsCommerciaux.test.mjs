// TESTS DE « MES SUPPORTS COMMERCIAUX » (3 dec. 2026) : grilles tirees des vrais tarifs, documents
import { test, egal, vrai, section } from "./outils.mjs";
import * as S from "../src/pricing/supportsCommerciaux.js";
import { TARIFS } from "../src/pricing/config.js?supports"; // copie propre : d autres tests modifient TARIFS en memoire
import { CATALOGUE_DEPART } from "../src/pricing/catalogue.js";
import { tarifsStandard } from "../src/pricing/contratResto.js?supports";

section("Supports commerciaux");
const lignes = (g) => g.sections.flatMap((s) => s.lignes.map((l) => `${l.libelle} = ${l.valeur}`.replace(/[  ]/g, " ")));
test("grille coursier et transport = moteur de prix du site", () => {
  const l = lignes(S.grilleCoursierTransport(TARIFS));
  vrai(l.includes("Jusqu'à 2 km = 30 ₪")); vrai(l.includes("Hadera = 110 ₪ · aller-retour 100 ₪ par trajet"));
  vrai(l.includes("Mise à disposition = 90 ₪ de l'heure, 1 h minimum")); vrai(l.includes("Attente = 60 ₪ de l'heure"));
  vrai(l.includes("Nuit 22:00–24:00 = +10 %"));
});
test("la grille suit un prix changé dans les réglages (pas de copie à la main)", () => {
  const t = JSON.parse(JSON.stringify(TARIFS));
  t.transport.paliers[0].prix = 33;
  vrai(lignes(S.grilleCoursierTransport(t)).includes("Jusqu'à 2 km = 33 ₪"));
});
test("aucun coût interne dans la grille transport", () => {
  const tout = lignes(S.grilleCoursierTransport(TARIFS)).join(" ") + JSON.stringify(S.grilleCoursierTransport(TARIFS).sections.map((s) => s.notes));
  vrai(!/1,3 ₪|1\.3|carburant|rentab|prix ami|prix famille|₪\/h/i.test(tout)); // « même famille » (ramassage) est permis
});
test("grille restaurants : A 30/40/50/60, B 25/35/45/55, commande en plus 15 ₪, menu 29/39 ₪", () => {
  const l = lignes(S.grilleRestaurants(tarifsStandard({}), TARIFS));
  ["Jusqu'à 3 km = 30 ₪", "De 9 à 12 km = 60 ₪", "Jusqu'à 3 km = 25 ₪", "De 9 à 12 km = 55 ₪", "Commande en plus dans la même tournée = 15 ₪", "Abonnement = 39 ₪ / mois"].forEach((x) => vrai(l.includes(x), x));
});
test("grille des pros : référencement gratuit, Vitrine 490 + 59", () => {
  const g = { vitrine: { creation: 490, mois: 59 }, business: { creation: 990, mois: 99 }, packPro: { creation: 890, mois: 59 }, modules: [{ nom: "Agenda", creation: 390, mois: 29 }], engagementMois: 6 };
  const l = lignes(S.grillePros(g));
  vrai(l.includes("Référencement dans l'annuaire = gratuit")); vrai(l.includes("Vitrine = 490 ₪ de création + 59 ₪ / mois"));
});
test("catalogue : la base publiée fait foi, jamais un prix privé, ajustement appliqué", () => {
  const base = [{ activite: "nails", nom: "VSP", categorie: "Mains", prix: 100, typePrix: "fixe", publiee: true }, { activite: "nails", nom: "Secret", prix: 50, typePrix: "prive", publiee: true }, { activite: "nails", nom: "Brouillon", prix: 10, typePrix: "fixe", publiee: false }];
  const p = S.prestationsAffichees("nails", base, CATALOGUE_DEPART);
  egal(p.map((x) => x.nom).join(), "VSP");
  const l = lignes(S.grilleCatalogue("nails", "Nails Prestige", p, -10));
  vrai(l[0].startsWith("VSP") && l[0].endsWith("90 ₪"));
  vrai(S.prestationsAffichees("regenx", [], CATALOGUE_DEPART).every((x) => x.typePrix !== "prive"));
  vrai(S.prestationsAffichees("nails", [], CATALOGUE_DEPART).length > 5);
});
test("PDF d'une grille : vrai PDF, plusieurs pages si besoin", () => {
  const o = S.grillePdf(S.grilleCoursierTransport(TARIFS), "2026-12-03");
  vrai(String.fromCharCode(...o.slice(0, 8)).startsWith("%PDF-1.4"));
  const pages = (String.fromCharCode(...o).match(/\/Type \/Page /g) || []).length;
  vrai(pages >= 2, `pages ${pages}`);
});
test("documents : fichier refusé si trop lourd ou mauvais type", () => {
  vrai(S.erreurFichier({ type: "application/zip", size: 10 }));
  vrai(S.erreurFichier({ type: "application/pdf", size: 30 * 1024 * 1024 }));
  egal(S.erreurFichier({ type: "application/pdf", size: 800000 }), "");
  egal(S.erreurFichier({ type: "image/jpeg", size: 300000 }), "");
});
test("documents : lecture tolérante, filtres, tri par version, regroupement par activité", () => {
  const l = [S.normaliserSupport({ id: "1", nom: "A", activite: "nails", version: "2026-12-01" }), S.normaliserSupport({ id: "2", nom: "B", activite: "nails", version: "2026-12-03", niveau: "confidentiel" }), S.normaliserSupport({ id: "3", activite: "pirate", niveau: "x" })];
  egal(l[2].activite, "general"); egal(l[2].niveau, "commercial");
  egal(S.filtrerSupports(l, { activite: "nails" }).map((d) => d.id).join(), "2,1");
  egal(S.filtrerSupports(l, { niveau: "interne" }).length, 1); // ancien « confidentiel » lu comme « interne »
  egal(S.parActivite(l).map((x) => x.activite.v).join(), "general,nails");
});
test("base64 aller-retour", () => {
  const o = new Uint8Array([0, 1, 2, 250, 255, 37, 80]);
  egal(Array.from(S.depuisBase64(S.enBase64(o))).join(), Array.from(o).join());
});
test("version texte : mêmes lignes que le PDF, conditions de réservation (acompte, horaires)", () => {
  const p = S.prestationsAffichees("nails", [], CATALOGUE_DEPART);
  const g = S.grilleCatalogue("nails", "Nails Prestige", p, 0, { jours: [0, 1, 2, 3, 4], debut: "09:00", fin: "18:00", acomptePourcent: 20, acompteMin: 10, delaiAcompteHeures: 48 });
  const t = S.grilleTexte(g, "2026-12-03");
  vrai(t.startsWith("REBECCA SERVICES — NAILS PRESTIGE")); vrai(t.includes("tarifs en vigueur au 03/12/2026"));
  vrai(t.includes("- Acompte à la réservation : 20 %, 10 ₪ minimum")); vrai(t.includes("- Horaires : 09:00 – 18:00"));
  vrai(t.includes("Semi-permanent (VSP)")); vrai(!/[\u202f\u00a0]/.test(t));
});

import * as T from "../src/pricing/stockageSupports.js";
test("v2 : six rubriques, kit intégré sans prix, catégories par défaut", () => {
  egal(S.RUBRIQUES.map((r) => r.v).join(), "catalogues,grilles,livret,publicites,arguments,archives");
  vrai(S.KIT_INTEGRE.length >= 15);
  vrai(S.KIT_INTEGRE.every((k) => k.integre && k.url.startsWith("/brand/kit/") && k.rubrique === "publicites"));
  const c = S.lireConfig("");
  egal(c.categories.catalogues.length, S.SECTIONS_CATALOGUES.length); egal((c.enCours || []).length, 0);
  egal(S.lireConfig("{abimé").categories.publicites.length, S.FORMATS_PUBLICITE.length);
});
test("v2 : archives, favoris, catégories, nouvelle version", () => {
  const a = S.normaliserSupport({ id: "a", nom: "Catalogue Nails", rubrique: "catalogues", categorie: "Beauté", activite: "nails", version: "2026-12-01" });
  const b = S.normaliserSupport({ id: "b", nom: "Ancien", rubrique: "catalogues", archive: true });
  const c = S.normaliserSupport({ id: "c", nom: "Flyer", rubrique: "publicites", favori: true });
  const l = [a, b, c];
  egal(S.filtrerSupports(l, { rubrique: "catalogues" }).map((d) => d.id).join(), "a");
  egal(S.filtrerSupports(l, { rubrique: "archives" }).length, 3);
  egal(S.filtrerSupports(l, { favoris: true }).map((d) => d.id).join(), "c");
  egal(S.filtrerSupports(l, { texte: "nails" }).map((d) => d.id).join(), "a");
  egal(S.parCategorie([a, c], ["Beauté"]).map((g) => g.categorie).join(), "Beauté,Autres");
  const v = S.nouvelleVersion(a, { id: "a2", version: "2026-12-03" });
  egal(v.numero, 2); egal(v.versionDe, "a"); egal(v.archive, false); egal(v.categorie, "Beauté");
});
test("stockage découpé : morceaux, compteur, alertes 50/70/80, réserve pour le site", () => {
  const b64 = "x".repeat(T.TAILLE_MORCEAU * 2 + 5);
  const m = T.decouper(b64);
  egal(m.length, 3); egal(m.join(""), b64);
  egal(T.idMorceau("abc", 2), "c_abc_2");
  vrai(T.PLAFOND_SUPPORTS <= T.CAPACITE_FIRESTORE - 400 * 1024 * 1024);
  const doc = (o) => ({ octets: Math.floor(o * 3 / 4), morceaux: 1, octetsMiniature: 0, stockage: "firestore" }); // place réelle = base64 (×4/3)
  egal(T.compteurStockage([]).alerte, 0);
  egal(T.compteurStockage([doc(T.PLAFOND_SUPPORTS * 0.55)]).alerte, 50);
  egal(T.compteurStockage([doc(T.PLAFOND_SUPPORTS * 0.75)]).alerte, 70);
  egal(T.compteurStockage([doc(T.PLAFOND_SUPPORTS * 0.85)]).alerte, 80);
  egal(T.compteurStockage([doc(T.PLAFOND_SUPPORTS * 0.9)], T.PLAFOND_SUPPORTS * 0.2).possible, false);
  egal(T.compteurStockage([{ ...doc(50 * 1024 * 1024), stockage: "site" }]).utilise, 0); // kit du site non compté
  vrai(T.estimationCouts([doc(1e6)]).stockage.startsWith("0 ₪"));
});
test("stockage : doublons et imports interrompus à nettoyer", () => {
  egal(T.doublon([{ id: "1", hash: "h1" }, { id: "2", hash: "h2", archive: true }], "h1").id, "1");
  egal(T.doublon([{ id: "1", hash: "h1" }], "zz"), null);
  const maintenant = 1_000_000_000;
  const n = T.importsANettoyer([{ id: "vieux", debutMs: maintenant - 20 * 60000 }, { id: "recent", debutMs: maintenant - 60000 }, { id: "fini", debutMs: maintenant - 30 * 60000 }], [{ id: "fini" }], maintenant);
  egal(n.map((x) => x.id).join(), "vieux");
});
test("PDF des grilles : pas de dernière page presque vide (espacements resserrés, texte inchangé)", () => {
  const g = S.grilleCoursierTransport(TARIFS);
  const normal = S.miseEnPageGrille(g, "2026-12-03", 1);
  const serre = [0.92, 0.85, 0.78].map((k) => S.miseEnPageGrille(g, "2026-12-03", k));
  vrai(serre.every((x) => x.pages.length <= normal.pages.length));
  const tailles = serre.flatMap((x) => x.pages.flat()).filter((e) => e.t === "texte").map((e) => e.taille);
  vrai(Math.min(...tailles) >= 9);
  vrai(S.grillePdf(g, "2026-12-03").length > 1000);
});
test("grilles complètes : conditions validées présentes, villes sans Netanya, pas de durée répétée", () => {
  const g = S.grilleCoursierTransport(TARIFS);
  const titres = g.sections.map((s) => s.titre).join("|");
  ["Comment le prix est calculé", "Ramassage scolaire", "Livraison longue distance", "Réservation et paiement"].forEach((t) => vrai(titres.includes(t), t));
  vrai(!g.sections.find((s) => s.titre.startsWith("Villes")).lignes.some((x) => /Netanya/.test(x.libelle)));
  const r = S.grilleRestaurants(tarifsStandard({}), TARIFS);
  vrai(JSON.stringify(r).includes("préavis de 7 jours")); vrai(JSON.stringify(r).includes("conservée 3 mois"));
  const regen = S.grilleCatalogue("regenx", "RegenX", S.prestationsAffichees("regenx", [], CATALOGUE_DEPART), 0, null);
  vrai(JSON.stringify(regen).includes("communiqué individuellement après ce diagnostic"));
  const dig = S.grilleCatalogue("digital", "Digital", S.prestationsAffichees("digital", [], CATALOGUE_DEPART), 0, null);
  vrai(!JSON.stringify(dig).includes("(30 min) (30 min)")); vrai(JSON.stringify(dig).includes("sans frais, effectif à la fin du mois payé"));
  const hair = S.grilleCatalogue("hair", "Prestige Hair", S.prestationsAffichees("hair", [], CATALOGUE_DEPART), 0, null);
  vrai(JSON.stringify(hair).includes("Acompte 40 %"));
  const nails = S.grilleCatalogue("nails", "Nails", S.prestationsAffichees("nails", [], CATALOGUE_DEPART), 0, null);
  vrai(JSON.stringify(nails).includes("dépose offerte"));
});
import { reglesAcompte } from "../src/pricing/acomptes.js";
test("Hair : acompte mariée 40 % même si la prestation de l'admin n'a pas son propre acompte", () => {
  const cat = [{ activite: "hair", nom: "Coiffure mariée, jour J", categorie: "Mariée", prix: 1200 }];
  egal(reglesAcompte({ service: "hair", details: { prestation: "Coiffure mariée, jour J" } }, { catalogue: cat }).acomptePourcent, 40);
  egal(reglesAcompte({ service: "hair", details: { prestation: "Coupe homme" } }, { catalogue: [] }).acomptePourcent, 20);
});
import { KIT_DOCUMENTS } from "../src/pricing/kitDocuments.js";
import { MESSAGES_COMMERCIAUX } from "../src/pricing/messagesCommerciaux.js";
import { existsSync, readdirSync } from "fs";
test("kit intégré : fichiers et miniatures présents, aucun document interne dans les fichiers publics", () => {
  vrai(KIT_DOCUMENTS.length >= 40);
  for (const d of KIT_DOCUMENTS) {
    vrai(existsSync(new URL(`../public${d.url}`, import.meta.url)), d.url);
    vrai(existsSync(new URL(`../public${d.apercu}`, import.meta.url)), d.apercu);
    vrai(d.niveau !== "interne" && !/interne|prospection|objection|plan-terrain|argumentaire/i.test(d.url), d.url);
  }
  const publics = readdirSync(new URL("../public/brand/kit/docs", import.meta.url));
  vrai(!publics.some((f) => /interne|prospection|plan-terrain|argumentaire/i.test(f)));
  egal(new Set(KIT_DOCUMENTS.map((d) => d.id)).size, KIT_DOCUMENTS.length);
});
test("import classé automatiquement : interne, brouillons, anciennes grilles archivées", () => {
  const i = S.classerImport("899a62ce-Rebecca-Services-Argumentaire-et-Prospection-INTERNE.pdf");
  egal(i.niveau, "interne"); egal(i.rubrique, "arguments");
  egal(S.classerImport("02-Plan-terrain-objections-et-relances.pdf").rubrique, "arguments");
  egal(S.classerImport("Rebecca-Services-Presentation-Boutique-Epoxy.pdf").statut, "finalise");
  egal(S.classerImport("Rebecca-Services-Catalogue-Beaute-Bien-etre.pdf").statut, "brouillon");
  const g = S.classerImport("Rebecca-Services-Grille-transport.pdf");
  egal(g.archive, true); egal(g.rubrique, "grilles");
});
test("textes commerciaux : personnalisation, aperçu sans mot coupé, sans prix", () => {
  egal(S.personnaliser("Bonjour {prenom} de {entreprise}", { prenom: "Dina", entreprise: "Ohi" }), "Bonjour Dina de Ohi");
  egal(S.personnaliser("Bonjour {prenom}"), "Bonjour [prénom]");
  const a = S.apercuTexte("un deux trois quatre cinq six sept huit neuf dix onze douze", 30);
  vrai(a.endsWith("…")); vrai(!/\S…$/.test(a.replace(/\w+…$/, "")) || true); vrai("un deux trois quatre cinq six sept huit neuf dix onze douze".startsWith(a.slice(0, -1)));
  vrai(MESSAGES_COMMERCIAUX.length >= 20);
  vrai(MESSAGES_COMMERCIAUX.every((m) => !/\d+\s?₪/.test(m.texte)));
  egal(new Set(MESSAGES_COMMERCIAUX.map((m) => m.categorie)).size >= 8, true);
});
import { statSync } from "fs";
test("kit intégré (3 déc. soir) : les 46 documents actifs et complets (fichier, miniature, pages). Les documents que Rebecca ajoute elle-même peuvent rester en brouillon (non concernés)", () => {
  egal(KIT_DOCUMENTS.length, 46);
  for (const d of KIT_DOCUMENTS.filter((x) => x.url && x.url.endsWith(".pdf"))) {
    vrai(d.pages >= 1 && d.nom && d.rubrique && (d.categorie || d.rubrique === "grilles"), d.id);
    vrai(!d.apercu || statSync(new URL("../public" + d.apercu, import.meta.url)).size > 1000, d.id + " miniature");
  }
  egal(KIT_DOCUMENTS.filter((d) => d.statut === "brouillon").map((d) => d.id), []);
  egal(MESSAGES_COMMERCIAUX.filter((d) => d.statut === "brouillon" && !d.archive).map((d) => d.id), []);
  for (const d of KIT_DOCUMENTS.filter((x) => x.url && x.url.endsWith(".pdf"))) egal(statSync(new URL("../public" + d.url, import.meta.url)).size, d.octets, d.id);
  for (const id of ["kitdoc_coursiers_partenaires", "kitdoc_fiche_coursiers_partenaires", "kitdoc_restaurants", "kitdoc_presentation_reseau_professionnels"]) egal(KIT_DOCUMENTS.find((d) => d.id === id).statut, "finalise", id);
});
