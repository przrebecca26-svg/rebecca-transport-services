// PROPOSITION COMMERCIALE (simulateur, 3 decembre 2026) - complete l'onglet « Forfait et tarif » des Pages pros
// sans le dupliquer : on part du calcul existant (pricing/pagesPro.js calculTarif), on n'invente aucun prix.
// Ajouts du cahier des charges (section 9 quint.) : cout total sur une duree, proposition en PDF, message WhatsApp pret,
// proposition enregistree (collection propositionsCommerciales, regles v43 : Rebecca seule).
import { A4, couper, fabriquerPdf } from "./pdfSimple.js";

const NOIR = "#141214";
const ROSE = "#e7a9b4";
const OR = "#c9967a";
const CREME = "#faf6f2";
const GRIS = "#6b5d60";
const shek = (n) => `${(Math.round(Number(n || 0) * 100) / 100).toLocaleString("fr-FR")} ₪`;
const fr = (d) => (d ? d.split("-").reverse().join("/") : "");

export const DUREES_CALCUL = [6, 12, 24, 36];

// Cout total sur « mois » mois : creation + abonnement des mois payes (les mois offerts ne sont pas payes)
export function coutSurDuree(c, mois = 12) {
  const n = Math.max(1, Math.min(60, Math.round(Number(mois) || 12)));
  const offerts = Math.min(n, Math.max(0, Number(c.moisOfferts) || 0));
  const moisPayes = n - offerts;
  const total = Math.round((Number(c.totalCreation) || 0) + (Number(c.totalMensuel) || 0) * moisPayes);
  const grille = Math.round((Number(c.grilleCreation) || 0) + (Number(c.grilleMensuel) || 0) * n);
  return { mois: n, moisOfferts: offerts, moisPayes, total, grille, economie: Math.max(0, grille - total), moyenneParMois: Math.round(total / n) };
}

// Message WhatsApp pret a envoyer (prix = ceux que Rebecca a fixes pour ce client)
export function messageProposition({ prenom = "", nomCommerce = "", formule = "", c, mois = 12 }) {
  const d = coutSurDuree(c, mois);
  const lignes = [
    `Bonjour${prenom ? " " + prenom : ""}, c'est Rebecca de Rebecca Services.`,
    `Voici ma proposition${nomCommerce ? ` pour ${nomCommerce}` : ""} : formule ${formule}.`,
    "",
    ...c.lignes.filter((l, i) => i === 0 || l.creation || l.mensuel || l.offerte).map((l) => `• ${l.nom}${l.offerte ? " (offert)" : ""}`),
    "",
    `Création : ${c.creationOfferte || !c.totalCreation ? "offerte" : shek(c.totalCreation)}`,
    `Abonnement : ${shek(c.totalMensuel)} par mois`,
  ];
  if (c.moisOfferts > 0) lignes.push(`🎁 ${c.moisOfferts} mois d'abonnement offert${c.moisOfferts > 1 ? "s" : ""}`);
  lignes.push(`Sur ${d.mois} mois : ${shek(d.total)} au total${d.economie > 0 ? ` (soit ${shek(d.economie)} d'économie)` : ""}.`);
  lignes.push("", "Je reste disponible pour en parler ou pour adapter l'offre à vos besoins.");
  return lignes.join("\n");
}

// Proposition figee (enregistree dans propositionsCommerciales) : jamais recalculee si la grille change
export function propositionDepuisCalcul({ c, formule, modules = [], mois = 12, proId = "", pageId = "", prospectId = "", nom = "", quandMs = Date.now() }) {
  const d = coutSurDuree(c, mois);
  return {
    leMs: quandMs, proId: String(proId).slice(0, 30), pageId: String(pageId).slice(0, 40), prospectId: String(prospectId).slice(0, 30),
    nom: String(nom).slice(0, 80), formule, modules: [...modules].slice(0, 12),
    lignes: c.lignes.map((l) => ({ nom: l.nom, creation: l.creation, mensuel: l.mensuel, offerte: !!l.offerte })),
    totalCreation: c.totalCreation, totalMensuel: c.totalMensuel, moisOfferts: c.moisOfferts || 0, creationOfferte: !!c.creationOfferte,
    duree: d.mois, totalDuree: d.total, economie: d.economie, statut: "envoyee",
  };
}

// Proposition en PDF (une page A4 aux couleurs de Rebecca Services)
export function propositionPdf({ nomCommerce = "", prenom = "", formule = "", c, mois = 12, date = "", validite = "" }) {
  const L = A4.largeur;
  const m = 50;
  const el = [];
  const d = coutSurDuree(c, mois);
  el.push({ t: "rect", x: 0, y: 0, w: L, h: 110, fond: NOIR });
  el.push({ t: "texte", x: m, y: 52, texte: "Rebecca Services", taille: 24, gras: true, couleur: CREME });
  el.push({ t: "texte", x: m, y: 78, texte: "Proposition commerciale · Digital & Applications", taille: 10, couleur: ROSE });
  el.push({ t: "trait", x1: 0, y1: 110, x2: L, y2: 110, couleur: OR, epaisseur: 3 });
  let y = 150;
  el.push({ t: "texte", x: m, y, texte: `Pour : ${nomCommerce || prenom || ""}`, taille: 16, gras: true, couleur: NOIR });
  y += 22;
  el.push({ t: "texte", x: m, y, texte: `Formule ${formule}${date ? ` · proposée le ${fr(date)}` : ""}`, taille: 11, couleur: GRIS });
  y += 34;
  el.push({ t: "texte", x: L - m - 110, y, texte: "Création", taille: 10, gras: true, couleur: GRIS, align: "droite" });
  el.push({ t: "texte", x: L - m, y, texte: "Par mois", taille: 10, gras: true, couleur: GRIS, align: "droite" });
  y += 18;
  for (const l of c.lignes) {
    const morceaux = couper(`${l.nom}${l.offerte ? " (offert)" : ""}`, 11, L - 2 * m - 230);
    morceaux.forEach((t, i) => el.push({ t: "texte", x: m, y: y + i * 15, texte: t, taille: 11, couleur: NOIR }));
    el.push({ t: "texte", x: L - m - 110, y, texte: shek(l.creation), taille: 11, couleur: NOIR, align: "droite" });
    el.push({ t: "texte", x: L - m, y, texte: shek(l.mensuel), taille: 11, couleur: NOIR, align: "droite" });
    y += 15 * morceaux.length + 6;
    el.push({ t: "trait", x1: m, y1: y - 2, x2: L - m, y2: y - 2, couleur: "#e3d6d2" });
    y += 10;
  }
  y += 10;
  const total = (libelle, valeur, gras = true) => {
    el.push({ t: "texte", x: m, y, texte: libelle, taille: 12, gras, couleur: NOIR });
    el.push({ t: "texte", x: L - m, y, texte: valeur, taille: 12, gras, couleur: NOIR, align: "droite" });
    y += 20;
  };
  total("Création", c.creationOfferte || !c.totalCreation ? "offerte" : shek(c.totalCreation));
  total("Abonnement", `${shek(c.totalMensuel)} / mois`);
  if (c.moisOfferts > 0) total("Mois d'abonnement offerts", String(c.moisOfferts), false);
  el.push({ t: "rect", x: m, y: y - 4, w: L - 2 * m, h: 46, fond: "#f3e4e2" });
  y += 14;
  total(`Total sur ${d.mois} mois`, shek(d.total));
  y += 4;
  if (d.economie > 0) total("Économie par rapport à la grille", shek(d.economie), false);
  y += 16;
  const textes = [
    "Le site est réalisé et mis en ligne par Rebecca Services. Les textes et les photos sont fournis par le client ou préparés ensemble.",
    validite ? `Proposition valable jusqu'au ${fr(validite)}.` : "",
    "Contact : WhatsApp +972 54-738-0193 · rebeccaservices.com",
  ].filter(Boolean);
  for (const t of textes) for (const l of couper(t, 10, L - 2 * m)) { el.push({ t: "texte", x: m, y, texte: l, taille: 10, couleur: GRIS }); y += 14; }
  el.push({ t: "texte", x: L / 2, y: A4.hauteur - 30, texte: "rebeccaservices.com", taille: 9, couleur: OR, align: "centre" });
  return fabriquerPdf({ fond: CREME, elements: el, titre: `Proposition Rebecca Services ${nomCommerce}` });
}
