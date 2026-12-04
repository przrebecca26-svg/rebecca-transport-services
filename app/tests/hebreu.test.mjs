// 4 déc. 2026 : version hébraïque du site (traduction à l'affichage)
import { section, test, egal, vrai } from "./outils.mjs";
import { HE, MOTIFS_HE } from "../src/i18n/he.js";
import { avecEspaces, normaliser, traduireTexte } from "../src/i18n/traducteur.js";
section("Version hébraïque du site");
test("dictionnaire : clés normalisées, chaque valeur en hébreu ou nom de marque", () => {
  for (const [k, v] of Object.entries(HE)) {
    egal(normaliser(k), k, "clé non normalisée");
    vrai(typeof v === "string" && v.trim().length > 0, `vide : ${k}`);
    vrai(/[\u0590-\u05FF]/.test(v) || /Rebecca Services|Nails Prestige|RegenX|Prestige|Slim & Lift/.test(v), `pas d'hébreu : ${k} → ${v}`);
  }
});
test("traduction exacte, espaces gardés, texte inconnu laissé en français", () => {
  egal(traduireTexte("  Mon compte ", HE, MOTIFS_HE), "החשבון שלי");
  egal(avecEspaces(" Bonjour ", "שלום"), " שלום ");
  egal(traduireTexte("Texte inconnu du dictionnaire", HE, MOTIFS_HE), null);
  egal(traduireTexte("125 ₪", HE, MOTIFS_HE), null);
});
test("motifs avec une partie variable", () => egal(traduireTexte("Bonjour Naomie,", HE, MOTIFS_HE), "שלום Naomie,"));

// 4 déc. 2026, 17 h 45 : accueil fermé pour Chabbat (aperçu hébreu de Rebecca)
test("bandeau Chabbat fermé traduit", () => {
  egal(traduireTexte("Fermé", HE, MOTIFS_HE), "סגור");
  egal(traduireTexte("Chabbat · Reprise samedi 05/12 à 18:16", HE, MOTIFS_HE), "שבת · נפתח שוב ביום שבת 05/12 בשעה 18:16");
});
