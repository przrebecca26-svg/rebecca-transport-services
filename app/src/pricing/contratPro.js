// CONTRAT DIGITAL DES PROFESSIONNELS (Vitrine, Business, Pack Pro) — 4 déc. 2026, demande de Rebecca (13 h 08)
// « Elle a dit OK pour le tarif, j'attends le premier versement : comment j'ai le contrat pour lui envoyer ? »
// Le contrat part du TARIF ACCEPTÉ (figé dans l'historique de la page) : aucun prix n'est inventé ici.
// Création payable en plusieurs fois (échéancier), abonnement mensuel. Textes repris des conditions déjà validées
// (conditionsCommerciales.js › conditionsPros, engagement de la grille Digital).
import { A4, couper, fabriquerPdfPages } from "./pdfSimple.js";
import { conditionsPros } from "./conditionsCommerciales.js";

const NOIR = "#141214";
const ROSE = "#e7a9b4";
const OR = "#c9967a";
const CREME = "#faf6f2";
const GRIS = "#6b5d60";
const shek = (n) => `${(Math.round(Number(n || 0) * 100) / 100).toLocaleString("fr-FR")} ₪`;
const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;

// Même jour du mois, n mois plus tard (31 janv. + 1 mois = 28 ou 29 févr.)
export function moisApres(date, n) {
  const a = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)) - 1 + n, j = Number(date.slice(8, 10));
  const fin = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m, Math.min(j, fin))).toISOString().slice(0, 10);
}
// Création en n versements mensuels égaux (le dernier absorbe les arrondis), à partir du premier versement
export function echeancierCreation(total, n = 1, debut = "") {
  const nb = Math.max(1, Math.min(12, Math.round(Number(n) || 1)));
  const t = Math.max(0, Math.round(Number(total) || 0));
  if (!t) return [];
  const part = Math.floor(t / nb);
  return Array.from({ length: nb }, (_, i) => ({
    rang: i + 1,
    date: DATE_OK.test(debut) ? moisApres(debut, i) : "",
    montant: i === nb - 1 ? t - part * (nb - 1) : part,
  }));
}
export const numeroContrat = (k, nom = "") => `RS-D-${new Date(k.leMs || Date.now()).toISOString().slice(0, 10).replace(/-/g, "")}-${String(nom || "PRO").normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "PRO"}`;

// Contenu du contrat (sections de texte), à partir du tarif accepté k et des infos du client
export function texteContrat({ k, client = {}, grille = {}, formule = "" }) {
  const ech = k.echeancier && k.echeancier.length ? k.echeancier : echeancierCreation(k.creationOfferte ? 0 : k.totalCreation, 1, k.debut || "");
  const lignesPrix = (k.lignes || []).map((l) => `${l.nom}${l.offerte ? " (offert)" : ""} : création ${shek(l.creation)}${l.mensuel ? ` · ${shek(l.mensuel)} par mois` : ""}`);
  const cond = conditionsPros(grille)[0];
  const engagement = Number(grille.engagementMois) || 6;
  const sansEngagement = !!(k.tarif && k.tarif.sansEngagement);
  return [
    { titre: "Les parties", lignes: [
      "Rebecca Services — Rebecca Perez, travailleuse indépendante (osek patur), Netanya. WhatsApp +972 54-738-0193 · rebeccaservices.com",
      `Le client : ${client.nomCommercial || "—"}${client.nom ? `, représenté par ${client.nom}` : ""}${client.telephone ? ` · ${client.telephone}` : ""}${client.email ? ` · ${client.email}` : ""}${client.osek ? ` · osek ${client.osek}` : ""}`,
    ] },
    { titre: `Ce qui est commandé : formule ${formule}`, lignes: [
      ...cond.lignes.filter((x) => formule.toLowerCase().startsWith(x.libelle.toLowerCase()) || (formule.toLowerCase().includes("pack") && x.libelle === "Pack Pro")).map((x) => `${x.libelle} : ${x.valeur}.`),
      ...lignesPrix,
    ] },
    { titre: "Prix", lignes: [
      `Création : ${k.creationOfferte || !k.totalCreation ? "offerte" : shek(k.totalCreation)}.`,
      `Abonnement : ${shek(k.totalMensuel)} par mois${k.premierMoisPaye || k.debut ? `, à partir du ${fr(k.premierMoisPaye || k.debut)}` : ", à partir de la mise en ligne"}${k.moisOfferts ? ` (${k.moisOfferts} mois offerts)` : ""}.`,
      "Prix sans TVA (osek patur).",
    ] },
    { titre: ech.length > 1 ? `Paiement de la création en ${ech.length} fois` : "Paiement de la création", lignes: ech.length
      ? [...ech.map((e) => `Versement ${e.rang} : ${shek(e.montant)}${e.date ? ` — le ${fr(e.date)}` : e.rang === 1 ? " — à l'accord" : ""}`), "La création commence à réception du premier versement."]
      : ["Création offerte : rien à payer pour la création."] },
    { titre: "Engagement et fonctionnement", lignes: [
      sansEngagement ? "Abonnement sans engagement : le client peut l'arrêter quand il veut, par simple message, une petite modification par mois incluse." : `Engagement de ${engagement} mois pour l'abonnement, une petite modification par mois incluse.`,
      "Si l'abonnement s'arrête, la vitrine n'apparaît plus sur le site.",
      "Rebecca Services prépare la page et envoie un lien d'aperçu ; elle est mise en ligne avec l'accord du client.",
      "Paiements par Bit, PayBox, Revolut, PayPal, virement ou espèces.",
      ...cond.notes.filter((x) => !/^Engagement/.test(x)),
    ] },
    { titre: "Accord", lignes: [
      "Le client confirme son accord en répondant « Bon pour accord » sur WhatsApp, ou en signant ce document.",
    ] },
  ];
}

export function contratProPdf({ k, client = {}, grille = {}, formule = "", date = "" }) {
  const L = A4.largeur, H = A4.hauteur, m = 50;
  const pages = [[]];
  let el = pages[0];
  let y = 0;
  const nouvellePage = () => { el = []; pages.push(el); y = 60; };
  const place = (h) => { if (y + h > H - 70) nouvellePage(); };
  el.push({ t: "rect", x: 0, y: 0, w: L, h: 110, fond: NOIR });
  el.push({ t: "texte", x: m, y: 52, texte: "Rebecca Services", taille: 24, gras: true, couleur: CREME });
  el.push({ t: "texte", x: m, y: 78, texte: `Contrat Digital & Applications · n° ${numeroContrat(k, client.nomCommercial)}`, taille: 10, couleur: ROSE });
  el.push({ t: "trait", x1: 0, y1: 110, x2: L, y2: 110, couleur: OR, epaisseur: 3 });
  y = 145;
  el.push({ t: "texte", x: m, y, texte: `Formule ${formule}${date ? ` · le ${fr(date)}` : ""}`, taille: 14, gras: true, couleur: NOIR });
  y += 26;
  for (const sct of texteContrat({ k, client, grille, formule })) {
    place(40);
    el.push({ t: "texte", x: m, y, texte: sct.titre, taille: 12, gras: true, couleur: OR });
    y += 18;
    for (const ligne of sct.lignes) for (const t of couper(ligne, 10.5, L - 2 * m)) { place(15); el.push({ t: "texte", x: m, y, texte: t, taille: 10.5, couleur: NOIR }); y += 15; }
    y += 10;
  }
  place(90);
  el.push({ t: "texte", x: m, y, texte: "Pour Rebecca Services", taille: 10, gras: true, couleur: GRIS });
  el.push({ t: "texte", x: L / 2 + 10, y, texte: "Le client (« Bon pour accord »)", taille: 10, gras: true, couleur: GRIS });
  y += 50;
  el.push({ t: "trait", x1: m, y1: y, x2: L / 2 - 20, y2: y, couleur: "#cdbcb7" });
  el.push({ t: "trait", x1: L / 2 + 10, y1: y, x2: L - m, y2: y, couleur: "#cdbcb7" });
  pages.forEach((p, i) => p.push({ t: "texte", x: L / 2, y: H - 30, texte: `rebeccaservices.com · page ${i + 1} / ${pages.length}`, taille: 9, couleur: OR, align: "centre" }));
  return fabriquerPdfPages({ fond: CREME, pages, titre: `Contrat Rebecca Services ${client.nomCommercial || ""}` });
}

// Message WhatsApp qui accompagne le contrat : récapitulatif + premier versement
export function messageContrat({ k, client = {}, formule = "", liensPaiement = {} }) {
  const ech = k.echeancier && k.echeancier.length ? k.echeancier : echeancierCreation(k.creationOfferte ? 0 : k.totalCreation, 1, k.debut || "");
  const prenom = String(client.prenom || client.nom || "").trim().split(/\s+/)[0];
  const moyens = [
    liensPaiement.bit ? `Bit : ${liensPaiement.bit}` : "",
    liensPaiement.paybox ? `PayBox : ${liensPaiement.paybox}` : "",
    liensPaiement.revolut ? `Revolut : ${liensPaiement.revolut}` : "",
    liensPaiement.paypal ? `PayPal : ${liensPaiement.paypal}` : "",
  ].filter(Boolean);
  return [
    `Bonjour${prenom ? ` ${prenom}` : ""} 😊`,
    `Voici le contrat de ta formule ${formule} (en pièce jointe).`,
    `Création : ${k.creationOfferte || !k.totalCreation ? "offerte" : shek(k.totalCreation)}${ech.length > 1 ? `, en ${ech.length} versements de ${shek(ech[0].montant)}` : ""} · abonnement : ${shek(k.totalMensuel)} par mois.`,
    ech.length ? `Premier versement : ${shek(ech[0].montant)}${ech[0].date ? ` (le ${fr(ech[0].date)})` : ""}. Je commence ta vitrine dès sa réception.` : "",
    moyens.length ? `Pour payer :\n${moyens.join("\n")}` : "",
    "Si tout est bon pour toi, réponds simplement « Bon pour accord » 🙏",
    "Rebecca – Rebecca Services",
  ].filter(Boolean).join("\n");
}
