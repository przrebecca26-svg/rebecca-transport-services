// STATISTIQUES DES PARTENAIRES (4 déc. 2026, Rebecca 14 h 12)
// « Voir d'où viennent les vues et les clics (pub Insta, Facebook, lien perso du pro…), par partenaire et par
//   catégorie, et pouvoir envoyer moi-même son bilan au pro. »
// Chaque action est un petit événement anonyme (statsEvenements, règles v47) : où (annuaire / vitrine), quel pro,
// quoi (vue, WhatsApp, appel, rendez-vous…), d'où (source), quel jour. Aucune donnée personnelle du visiteur.

export const SOURCES = [
  { v: "insta", l: "Instagram" },
  { v: "facebook", l: "Facebook" },
  { v: "tiktok", l: "TikTok" },
  { v: "google", l: "Google" },
  { v: "whatsapp", l: "WhatsApp" },
  { v: "perso", l: "Lien perso du pro" },
  { v: "partage", l: "Partage d'un visiteur" },
  { v: "qr", l: "QR code / affiche" },
  { v: "annuaire", l: "Annuaire du site" },
  { v: "site", l: "Site Rebecca Services" },
  { v: "direct", l: "Lien direct / inconnu" },
];
export const TYPES = [
  { v: "vue", l: "Vues", ic: "👁" },
  { v: "whatsapp", l: "Clics WhatsApp", ic: "💬" },
  { v: "appel", l: "Appels", ic: "📞" },
  { v: "rdv", l: "Rendez-vous", ic: "📅" },
  { v: "reseaux", l: "Clics réseaux (Insta, catalogue…)", ic: "📸" },
  { v: "catalogue", l: "Menu / catalogue", ic: "📖" },
  { v: "itineraire", l: "Itinéraires", ic: "🧭" },
  { v: "commande", l: "Commandes en ligne", ic: "🛒" },
  { v: "partage", l: "Partages", ic: "🔗" },
  // 6 déc. 2026 (Rebecca : « à chaque fois que quelqu'un rentre dans le site, ça me marque une vue ») : tout le site
  { v: "visite", l: "Visites du site", ic: "🌐" },
  { v: "page", l: "Pages vues", ic: "📄" },
];
export const SOURCES_OK = SOURCES.map((s) => s.v);
export const TYPES_OK = TYPES.map((t) => t.v);
const ALIAS = { ig: "insta", instagram: "insta", fb: "facebook", tt: "tiktok", wa: "whatsapp", affiche: "qr", flyer: "qr", pro: "perso" };
const nomSource = (v) => (SOURCES.find((s) => s.v === v) || {}).l || v;
const nomType = (v) => (TYPES.find((t) => t.v === v) || {}).l || v;

// D'où vient le visiteur : paramètre ?s= (ou utm_source) d'abord, puis le navigateur intégré d'Instagram, Facebook
// ou TikTok (reconnu tout seul, sans lien spécial : 6 déc. 2026), sinon le site d'où il arrive
export function sourceDepuis({ search = "", hash = "", referrer = "", hote = "", ua = "" } = {}) {
  const lire = (q) => { try { const p = new URLSearchParams(q); return (p.get("s") || p.get("utm_source") || "").toLowerCase().trim(); } catch { return ""; } };
  const brut = lire(search) || lire((hash.split("?")[1] || ""));
  const s = ALIAS[brut] || brut;
  if (SOURCES_OK.includes(s)) return s;
  const u = String(ua || "");
  if (/Instagram/i.test(u)) return "insta";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/.test(u)) return "facebook";
  if (/musical_ly|TikTok|BytedanceWebview|trill_/i.test(u)) return "tiktok";
  const r = String(referrer || "").toLowerCase();
  if (!r) return "direct";
  if (/instagram\.com/.test(r)) return "insta";
  if (/(facebook\.com|fb\.com|fb\.me|messenger\.com)/.test(r)) return "facebook";
  if (/tiktok\.com/.test(r)) return "tiktok";
  if (/google\./.test(r)) return "google";
  if (/(whatsapp\.com|wa\.me)/.test(r)) return "whatsapp";
  if (hote && r.includes(hote)) return "site";
  if (/rebeccaservices\.com|netlify\.app/.test(r)) return "site";
  return "direct";
}

// 6 déc. 2026 : adresse sans les paramètres de suivi (?s=, utm_…) pour que la bonne page s'ouvre
// (#/pro?s=whatsapp ouvrait l'accueil) ; les autres paramètres (parrain…) restent.
export function hashSansSuivi(hash = "") {
  const h = String(hash || "");
  const i = h.indexOf("?");
  if (i < 0) return h;
  try {
    const p = new URLSearchParams(h.slice(i + 1));
    let change = false;
    for (const k of [...p.keys()]) if (k === "s" || k.startsWith("utm_")) { p.delete(k); change = true; }
    if (!change) return h;
    const reste = p.toString();
    return h.slice(0, i) + (reste ? `?${reste}` : "");
  } catch { return h; }
}

// Événement à écrire (validé comme dans les règles)
export function evenement({ lieu, ref, type, source, jour }) {
  if (!["annuaire", "vitrine", "site"].includes(lieu)) return null;
  if (!/^[A-Za-z0-9_-]{2,60}$/.test(String(ref || ""))) return null;
  if (!TYPES_OK.includes(type)) return null;
  if ((type === "visite" || type === "page") && lieu !== "site") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour || "")) return null;
  return { lieu, ref, type, source: SOURCES_OK.includes(source) ? source : "direct", jour };
}

// Type d'un clic dans une vitrine, d'après le lien touché
export function typeDuLien(href = "", { lienRdv = "", lienCommande = "", menuPdf = "" } = {}) {
  const h = String(href || "");
  if (!h || h.startsWith("#")) return "";
  if (/^tel:/i.test(h)) return "appel";
  if (/wa\.me|whatsapp\.com/i.test(h)) return /rendez-vous/i.test(decodeURIComponent(h)) ? "rdv" : "whatsapp";
  if (lienRdv && h === lienRdv) return "rdv";
  if (lienCommande && h === lienCommande) return "commande";
  if (menuPdf && h === menuPdf) return "catalogue";
  if (/waze\.com|maps\.google|goo\.gl\/maps/i.test(h)) return "itineraire";
  if (/instagram\.com|facebook\.com|tiktok\.com/i.test(h)) return "reseaux";
  if (/^https?:/i.test(h)) return "reseaux";
  return "";
}

const plus = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; return o; };
// Agrégation : evts = événements ; adresses = { adresseDeLaVitrine: proId } ; dossiers = [{ id, nomCommercial, categorie }]
export function agregerStats(evts = [], { adresses = {}, dossiers = [], du = "", au = "9999-12-31" } = {}) {
  const parPro = {};
  const total = { types: {}, sources: {}, lieux: {}, jours: {} };
  const catDe = Object.fromEntries((dossiers || []).map((d) => [d.id, d.categorie || "autre"]));
  const parCategorie = {};
  for (const e of evts || []) {
    if (!e || !e.jour || e.jour < du || e.jour > au) continue;
    if (e.lieu === "site") continue; // tout le site : voir agregerSite
    const proId = e.lieu === "vitrine" ? adresses[e.ref] || `page:${e.ref}` : e.ref;
    const p = parPro[proId] || (parPro[proId] = { proId, types: {}, sources: {}, lieux: {}, croise: {}, jours: {}, total: 0 });
    plus(p.types, e.type); plus(p.sources, e.source); plus(p.lieux, e.lieu); plus(p.jours, e.jour); p.total++;
    plus(p.croise, `${e.type}|${e.source}`);
    plus(total.types, e.type); plus(total.sources, e.source); plus(total.lieux, e.lieu); plus(total.jours, e.jour);
    const c = catDe[proId] || "autre";
    const pc = parCategorie[c] || (parCategorie[c] = { types: {}, total: 0 });
    plus(pc.types, e.type); pc.total++;
  }
  const lignes = Object.values(parPro).map((p) => ({
    ...p,
    vues: p.types.vue || 0,
    clics: Object.entries(p.types).filter(([k]) => k !== "vue").reduce((s, [, n]) => s + n, 0),
    meilleureSource: Object.entries(p.sources).sort((a, b) => b[1] - a[1])[0]?.[0] || "",
  })).sort((a, b) => b.total - a.total);
  return { lignes, total, parCategorie };
}

// ---------- Tout le site (6 déc. 2026) ----------
// Page du site d'après l'adresse, sans aucun code privé (on garde seulement le 1er mot : #/signer/CODE -> « signer »)
export function pageDuSite({ pathname = "/", hash = "" } = {}) {
  const v = /^\/p\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])\/?$/.exec(pathname || "") || /^#\/p\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?:[/?]|$)/.exec(hash || "");
  if (v) return `p-${v[1]}`;
  const h = String(hash || "");
  if (!h.startsWith("#/")) return "accueil";
  const morceaux = h.slice(2).split("?")[0].split("/");
  const m = (morceaux[0] || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30);
  if (!m) return "accueil";
  if (m === "admin" || m === "apercu") return null; // l'admin et les aperçus privés ne comptent jamais
  if (m === "rs") { const a = (morceaux[1] || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 20); return a ? `rs-${a}` : "rs"; }
  return m.length >= 2 ? m : "accueil";
}
const NOMS_PAGES = {
  accueil: "Accueil", pros: "Annuaire des professionnels", restaurants: "Restaurants partenaires", "restaurant-partenaire": "Inscription restaurant",
  partenaire: "Devenir partenaire", pro: "Inscription des pros", ramassage: "Ramassage scolaire", cadeau: "Carte cadeau", avis: "Laisser un avis",
  compte: "Espace client", "rs-nails": "Nails Prestige", "rs-hair": "Prestige Hair", "rs-regenx": "RegenX", "rs-slim": "Slim & Lift",
  "rs-epoxy": "Boutique Epoxy", "rs-digital": "Digital & Applications", "rs-transport": "Transport & livraison", legal: "Mentions légales", connexion: "Se connecter",
};
export const nomPage = (k) => NOMS_PAGES[k] || (String(k).startsWith("p-") ? `Vitrine /p/${String(k).slice(2)}` : `#/${k}`);
// Résumé du site : visites (une par visiteur et par visite), pages vues, clics, provenance des visites, pages, jours
export function agregerSite(evts = [], { du = "", au = "9999-12-31" } = {}) {
  const r = { visites: 0, pagesVues: 0, clics: {}, sources: {}, pages: {}, jours: {} };
  for (const e of evts || []) {
    if (!e || e.lieu !== "site" || !e.jour || e.jour < du || e.jour > au) continue;
    if (e.type === "visite") { r.visites++; plus(r.sources, e.source); plus(r.jours, e.jour); }
    else if (e.type === "page") { r.pagesVues++; plus(r.pages, e.ref); }
    else plus(r.clics, e.type);
  }
  return r;
}

export const pct = (n, sur) => (sur ? `${Math.round((n / sur) * 100)} %` : "0 %");

// Bilan à envoyer au pro (Rebecca l'envoie elle-même, rien d'automatique)
export function messageBilanPro({ prenom = "", nomCommercial = "", ligne, periode = "", avis = 0 }) {
  const p = String(prenom || "").trim().split(/\s+/)[0];
  const l = ligne || { types: {}, sources: {}, vues: 0, clics: 0 };
  const types = TYPES.filter((t) => t.v !== "vue" && l.types[t.v]).map((t) => `${t.ic} ${nomType(t.v)} : ${l.types[t.v]}`);
  const sources = Object.entries(l.sources || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, n]) => `• ${nomSource(s)} : ${n}`);
  return [
    `Bonjour${p ? ` ${p}` : ""} 🌸`,
    `Voici le bilan de ${nomCommercial ? `ta vitrine ${nomCommercial}` : "ta vitrine"} sur Rebecca Services${periode ? ` (${periode})` : ""} :`,
    "",
    `👁 Vues : ${l.vues || 0}`,
    ...types,
    ...(avis ? [`⭐ Avis affichés : ${avis}`] : []),
    ...(sources.length ? ["", "D'où viennent tes visiteurs :", ...sources] : []),
    "",
    "Je continue à faire connaître ta page. N'hésite pas à partager ton lien perso, c'est compté aussi !",
    "Rebecca Services",
  ].join("\n");
}

// Liens suivis : la même page, avec la source dans l'adresse (?s=insta…)
export function liensSuivis({ adresseVitrine = "", proId = "", site = "https://rebeccaservices.com" }) {
  const choix = [["insta", "Pub Instagram"], ["facebook", "Pub Facebook"], ["tiktok", "TikTok"], ["whatsapp", "Statut / groupe WhatsApp"], ["qr", "QR code / affiche"], ["perso", "Lien perso à donner au pro"]];
  return choix.map(([s, l]) => ({
    s, l,
    vitrine: adresseVitrine ? `${site}/p/${adresseVitrine}?s=${s}` : "",
    annuaire: proId ? `${site}/?s=${s}#/pros/${proId}` : "",
  }));
}
