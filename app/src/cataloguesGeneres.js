// CATALOGUES DE PRÉSENTATION GÉNÉRÉS PAR LE SITE (3 déc. 2026) — « Mes catalogues de présentation »
// Un catalogue par activité, toujours à jour : couverture (logo officiel de l'activité, accroche) + grille complète
// (prix actifs du site, conditions, options, explications). Rien n'est stocké : il est refait à chaque ouverture.
import { grillePdf } from "./pricing/supportsCommerciaux.js";

const LOGO = {
  general: "/brand/logo-medaillon%20.png", coursier: "/brand/logo-medaillon%20.png", restos: "/brand/logo-medaillon%20.png", pros: "/brand/logo-medaillon%20.png",
  nails: "/brand/logo-nails-prestige.png", hair: "/brand/logo-prestige-hair.png", slim: "/brand/logo-prestige-slim-lift.png", regenx: "/brand/logo-regenx.png",
  epoxy: "/brand/logo-epoxy.png", digital: "/brand/logo-digital-applications.png",
};
export const logoActivite = (a) => LOGO[a] || LOGO.general;
// Accroches : celles des visuels officiels du kit quand elles existent
const ACCROCHE = {
  general: "Votre temps est précieux, je vous aide à en profiter.",
  "coursier-transport": "Livraisons, courses, transport et ramassage scolaire, à Netanya et partout en Israël.",
  restos: "Votre vitrine, votre menu en ligne et vos livraisons, sans commission.",
  pros: "Faites-vous connaître auprès des clients de Netanya.",
  nails: "L'élégance au bout des doigts, jusque dans les moindres détails.",
  hair: "Coiffure, couleur et mise en beauté, avec 30 ans d'expérience.",
  slim: "Technologie avancée, au service de votre bien-être.",
  regenx: "Cheveux, barbe et sourcils : un protocole adapté après diagnostic.",
  epoxy: "L'art de sublimer vos intérieurs.",
  digital: "Sites et applications sur mesure, pensés pour votre activité.",
};
export const SECTION_CATALOGUE = {
  "coursier-transport": "Coursier, livraison et transport", restos: "Restaurants et traiteurs partenaires", pros: "Formules Vitrine, Business et Pack Pro",
  nails: "Nails Prestige", hair: "Prestige Hair", slim: "Prestige Slim & Lift", regenx: "RegenX", epoxy: "Boutique Epoxy et créations", digital: "Digital et applications",
};
const propre = (t) => String(t).replace(/[’‘]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, "-").replace(/₪/g, "ILS").replace(/[^\x20-\xFF]/g, "");
const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const cacheLogos = new Map();
async function logoPng(url) {
  if (!cacheLogos.has(url)) cacheLogos.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)).catch(() => null));
  return cacheLogos.get(url);
}

async function couverture(pdf, lib, { logo, titre, accroche, date }) {
  const { StandardFonts, rgb } = lib;
  const W = 595.28, H = 841.89;
  const p = pdf.addPage([W, H]);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const normal = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const simple = await pdf.embedFont(StandardFonts.Helvetica);
  p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.031, 0.027, 0.035) });
  p.drawRectangle({ x: 36, y: 36, width: W - 72, height: H - 72, borderColor: rgb(0.79, 0.62, 0.42), borderWidth: 0.8 });
  const o = await logoPng(logo);
  if (o) { try { const img = await pdf.embedPng(o); p.drawImage(img, { x: W / 2 - 125, y: H - 400, width: 250, height: 250 }); } catch (x) { /* logo facultatif */ } }
  const centre = (t, y, size, font, color) => { const s = propre(t); p.drawText(s, { x: Math.max(50, (W - font.widthOfTextAtSize(s, size)) / 2), y, size, font, color }); };
  centre("REBECCA SERVICES", H - 110, 11, simple, rgb(0.79, 0.62, 0.42));
  centre(titre, 320, 28, gras, rgb(0.98, 0.96, 0.95));
  // accroche sur une ou deux lignes
  const mots = propre(accroche).split(" "); const lignes = [""];
  for (const m of mots) { const t = (lignes[lignes.length - 1] + " " + m).trim(); if (normal.widthOfTextAtSize(t, 14) > W - 140) lignes.push(m); else lignes[lignes.length - 1] = t; }
  lignes.forEach((t, i) => centre(t, 285 - i * 20, 14, normal, rgb(0.91, 0.66, 0.71)));
  centre(`Catalogue de présentation · tarifs en vigueur au ${fr(date)}`, 220, 10, simple, rgb(0.79, 0.62, 0.42));
  centre("rebeccaservices.com  ·  WhatsApp 054 738 0193  ·  @rebecca_services", 90, 10, simple, rgb(0.85, 0.8, 0.78));
  centre("Netanya · partout en Israël selon disponibilités · fermé pendant Chabbat et les fêtes", 72, 8.5, simple, rgb(0.6, 0.55, 0.55));
}

// Catalogue d'une activité : couverture + grille complète (avec le logo dans le bandeau de la 1re page)
export async function catalogueActivite(g, date) {
  const lib = await import("pdf-lib");
  const pdf = await lib.PDFDocument.create();
  pdf.setTitle(`Rebecca Services - ${g.titre}`);
  await couverture(pdf, lib, { logo: logoActivite(g.activite === "coursier" ? "coursier" : g.activite), titre: g.titre, accroche: ACCROCHE[g.id] || ACCROCHE[g.activite] || ACCROCHE.general, date });
  const src = await lib.PDFDocument.load(grillePdf(g, date));
  const pages = await pdf.copyPages(src, src.getPageIndices());
  const o = await logoPng(logoActivite(g.activite));
  let img = null;
  try { if (o) img = await pdf.embedPng(o); } catch (x) { img = null; }
  pages.forEach((p, i) => { pdf.addPage(p); if (i === 0 && img) { const { width, height } = p.getSize(); p.drawImage(img, { x: width - 50 - 88, y: height - 99, width: 88, height: 88 }); } });
  return pdf.save({ useObjectStreams: true });
}

// Présentation générale : couverture + une page « Mes activités » et « Le réseau de partenaires »
export async function cataloguePresentation(date) {
  const lib = await import("pdf-lib");
  const { StandardFonts, rgb } = lib;
  const pdf = await lib.PDFDocument.create();
  pdf.setTitle("Rebecca Services - Présentation générale");
  await couverture(pdf, lib, { logo: LOGO.general, titre: "Présentation générale", accroche: ACCROCHE.general, date });
  const W = 595.28, H = 841.89;
  const p = pdf.addPage([W, H]);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const simple = await pdf.embedFont(StandardFonts.Helvetica);
  p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.98, 0.96, 0.95) });
  p.drawRectangle({ x: 0, y: H - 70, width: W, height: 70, color: rgb(0.078, 0.071, 0.078) });
  p.drawText("Rebecca Services", { x: 50, y: H - 44, size: 18, font: gras, color: rgb(0.98, 0.96, 0.95) });
  let y = H - 110;
  const titre = (t) => { p.drawText(propre(t), { x: 50, y, size: 14, font: gras, color: rgb(0.08, 0.07, 0.08) }); y -= 8; p.drawLine({ start: { x: 50, y }, end: { x: W - 50, y }, thickness: 0.8, color: rgb(0.79, 0.62, 0.42) }); y -= 20; };
  const ligne = (a, b) => { p.drawText(propre(a), { x: 50, y, size: 11, font: gras, color: rgb(0.1, 0.1, 0.1) }); const mots = propre(b).split(" "); let l = ""; let x0 = 210; for (const m of mots) { const t = (l + " " + m).trim(); if (simple.widthOfTextAtSize(t, 10.5) > W - 50 - x0) { p.drawText(l, { x: x0, y, size: 10.5, font: simple, color: rgb(0.25, 0.22, 0.22) }); y -= 14; l = m; } else l = t; } p.drawText(l, { x: x0, y, size: 10.5, font: simple, color: rgb(0.25, 0.22, 0.22) }); y -= 22; };
  titre("Mes activités");
  ligne("Transport & Livraison", "Coursier et livraison, courses et achats, petit déménagement, transport privé, aéroport Ben Gourion, Hatan & Kala, mise à disposition, ramassage scolaire.");
  ligne("Beauté & Bien-être", "Nails Prestige, Prestige Hair, RegenX (cheveux, barbe, sourcils), Prestige Slim & Lift.");
  ligne("Boutique & Créations", "Boutique Epoxy : créations en résine faites main, sur commande.");
  ligne("Digital & Applications", "Sites et applications sur mesure ; vitrines et espaces pro pour les partenaires.");
  y -= 6;
  titre("Le réseau de partenaires indépendants");
  ligne("Professionnels", "Référencement gratuit dans l'annuaire, ou formules Vitrine, Business et Pack Pro.");
  ligne("Restaurants et traiteurs", "Vitrine et menu en ligne sans commission, livraisons à la demande ou sur créneaux réservés.");
  ligne("Boutiques", "Vitrine en ligne reliée à WhatsApp et Instagram, livraisons à vos clientes.");
  p.drawText(propre("Les partenaires réalisent eux-mêmes leurs prestations (prestataires indépendants)."), { x: 50, y, size: 9.5, font: simple, color: rgb(0.45, 0.4, 0.4) });
  y -= 30;
  titre("Réserver");
  ligne("En ligne", "rebeccaservices.com : le prix s'affiche avant de réserver.");
  ligne("WhatsApp", "054 738 0193 · Instagram @rebecca_services");
  ligne("Horaires", "Fermé pendant Chabbat et les fêtes (2 h avant l'entrée, reprise 1 h après la sortie).");
  p.drawText("rebeccaservices.com", { x: W / 2 - 45, y: 30, size: 9, font: simple, color: rgb(0.79, 0.62, 0.42) });
  return pdf.save({ useObjectStreams: true });
}
