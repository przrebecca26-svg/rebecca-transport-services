// LOT 4 « MES MODÈLES » (3 decembre 2026) : Rebecca enregistre le style d'une page (couleurs, polices, disposition)
// pour le reutiliser sur d'autres pages. Textes et photos ne font jamais partie d'un modele.
// Stockage : admin/mesModelesPages { json } (collection admin : Rebecca seule).
import { DISPOSITIONS, POLICES, modele } from "./pagesPro.js";

export const MAX_MES_MODELES = 20;
const COULEUR = /^#[0-9a-fA-F]{6}$/;
const CLES_COULEURS = ["fond", "surface", "texte", "doux", "accent", "accent2"];
const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);

export function normaliserMonModele(m) {
  const v = m || {};
  const base = modele(v.base);
  const couleurs = {};
  for (const k of CLES_COULEURS) couleurs[k] = COULEUR.test((v.couleurs || {})[k] || "") ? v.couleurs[k] : base.couleurs[k];
  const disposition = {};
  for (const k of Object.keys(DISPOSITIONS)) {
    const x = (v.disposition || {})[k];
    disposition[k] = DISPOSITIONS[k].some((o) => o.v === x) ? x : base.disposition[k];
  }
  return {
    id: txt(v.id, 30),
    nom: txt(v.nom, 40) || "Mon modèle",
    base: base.id,
    couleurs,
    policeTitre: POLICES.some((p) => p.id === v.policeTitre) ? v.policeTitre : base.titre,
    policeTexte: POLICES.some((p) => p.id === v.policeTexte) ? v.policeTexte : base.texte,
    disposition,
    creeLeMs: Number(v.creeLeMs) || 0,
  };
}
export function lireMesModeles(json) {
  try {
    const l = JSON.parse(json || "[]");
    return (Array.isArray(l) ? l : []).map(normaliserMonModele).filter((m) => m.id).slice(0, MAX_MES_MODELES);
  } catch (x) {
    return [];
  }
}
export const idMonModele = () => `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e5).toString(36)}`;
// Le style de la page, enregistré sous un nom
export function modeleDepuisPage(page, nom, quandMs = Date.now()) {
  return normaliserMonModele({ id: idMonModele(), nom, base: page.modele, couleurs: page.couleurs, policeTitre: page.policeTitre, policeTexte: page.policeTexte, disposition: page.disposition, creeLeMs: quandMs });
}
// Ajoute en tête ; un modèle du même nom est remplacé ; 20 au plus
export function ajouterMonModele(liste, m) {
  const nom = m.nom.toLowerCase();
  return [m, ...(liste || []).filter((x) => x.nom.toLowerCase() !== nom)].slice(0, MAX_MES_MODELES);
}
// Applique le style ; textes, photos, produits, tarif et historique restent
export function appliquerMonModele(page, m) {
  const x = normaliserMonModele(m);
  return { ...page, modele: x.base, couleurs: { ...x.couleurs }, policeTitre: x.policeTitre, policeTexte: x.policeTexte, disposition: { ...x.disposition } };
}
// Un modèle « à moi » se présente comme un modèle du site (pour la vignette MiniModele)
export const commeModeleSite = (m) => ({ id: m.id, nom: m.nom, couleurs: m.couleurs, titre: m.policeTitre, texte: m.policeTexte, disposition: m.disposition });
