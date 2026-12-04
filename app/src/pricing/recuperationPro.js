// RÉCUPÉRATION D'UNE FICHE PRO SANS RIEN ÉCRASER (incident Mode & Tendances 26, 3 déc. 2026)
// Sources possibles : la vitrine du pro (générateur de pages), les sauvegardes automatiques du dimanche,
// les copies de sécurité quotidiennes de admin/prosDossiers. Règle : on ne remplit QUE des champs vides,
// et seulement ceux que Rebecca coche.
export const CHAMPS_FICHE = [
  { v: "metier", l: "Spécialité / métier" }, { v: "description", l: "Présentation" }, { v: "prestations", l: "Prestations" },
  { v: "tarifs", l: "Tarifs" }, { v: "villes", l: "Villes" }, { v: "zone", l: "Zone d'intervention" }, { v: "horaires", l: "Horaires" },
  { v: "telephone", l: "Téléphone" }, { v: "whatsapp", l: "WhatsApp" }, { v: "email", l: "E-mail" }, { v: "instagram", l: "Instagram" },
  { v: "facebook", l: "Facebook" }, { v: "tiktok", l: "TikTok" }, { v: "siteWeb", l: "Site web" }, { v: "siteDigital", l: "Lien de sa page" }, { v: "osek", l: "N° d'osek" },
  { v: "prenom", l: "Prénom" }, { v: "nom", l: "Nom" }, { v: "notePrivee", l: "Note privée" }, { v: "projetDigital", l: "Projet Digital" },
  { v: "compteEmail", l: "Compte de l'espace pro" },
];
const vide = (x) => x == null || (typeof x === "string" && !x.trim()) || (Array.isArray(x) && !x.length);

// Ce que la vitrine contient et que la fiche de l'annuaire peut reprendre
export function champsDepuisVitrine(page) {
  if (!page) return {};
  const p = {
    metier: page.specialite || "",
    description: page.presentation || "",
    tarifs: page.tarifsTexte || "",
    zone: page.zone || "",
    horaires: page.horaires || "",
    instagram: page.instagram || "",
    facebook: page.facebook || "",
    tiktok: page.tiktok || "",
    siteWeb: page.siteWeb || "",
    telephone: page.telephone || "",
    whatsapp: page.whatsapp || "",
    prestations: (page.produits || []).map((x) => x && (x.nom || x.titre)).filter(Boolean).join(", "),
    siteDigital: page.adresse ? `https://rebeccaservices.com/p/${page.adresse}` : "",
  };
  return Object.fromEntries(Object.entries(p).filter(([, v]) => !vide(v)));
}
// Propositions : champs vides dans la fiche et remplis dans la source
export function propositions(dossier, source) {
  return CHAMPS_FICHE.filter((c) => vide((dossier || {})[c.v]) && !vide((source || {})[c.v])).map((c) => ({ ...c, valeur: source[c.v] }));
}
// Différences complètes avec une ancienne version (pour comprendre ce qui a changé)
export function differences(dossier, ancien) {
  return CHAMPS_FICHE.filter((c) => String((dossier || {})[c.v] ?? "") !== String((ancien || {})[c.v] ?? "")).map((c) => ({ ...c, actuel: (dossier || {})[c.v] ?? "", ancien: (ancien || {})[c.v] ?? "" }));
}
// Complète sans jamais écraser un champ déjà rempli
export function completerSansEcraser(dossier, source, choisis) {
  const d = { ...dossier };
  const faits = [];
  for (const k of choisis || []) if (vide(d[k]) && !vide(source[k])) { d[k] = source[k]; faits.push(k); }
  return { dossier: d, faits };
}
// Retrouve un dossier dans une sauvegarde complète (JSON du dimanche)
export function dossierDansSauvegarde(json, id) {
  try {
    const s = typeof json === "string" ? JSON.parse(json) : json;
    const admin = (s && s.donnees && s.donnees.admin) || [];
    const doc = admin.find((x) => x && x.id === "prosDossiers");
    const liste = doc ? JSON.parse(doc.json || "[]") : [];
    return liste.find((d) => d && d.id === id) || null;
  } catch (x) { return null; }
}
export function dossierDansCopie(json, id) {
  try { return (JSON.parse(json || "[]") || []).find((d) => d && d.id === id) || null; } catch (x) { return null; }
}
