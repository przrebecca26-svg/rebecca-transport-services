// CONTRAT DIGITAL DES PROFESSIONNELS (Vitrine, Business, Pack Pro) — 4 déc. 2026, demande de Rebecca (13 h 08)
// « Elle a dit OK pour le tarif, j'attends le premier versement : comment j'ai le contrat pour lui envoyer ? »
// Le contrat part du TARIF ACCEPTÉ (figé dans l'historique de la page) : aucun prix n'est inventé ici.
// Création payable en plusieurs fois (échéancier), abonnement mensuel. Textes repris des conditions déjà validées
// (conditionsCommerciales.js › conditionsPros, engagement de la grille Digital).
import { A4, couper, fabriquerPdfPages } from "./pdfSimple.js";
import { conditionsPros } from "./conditionsCommerciales.js";
import { SIG_H, SIG_L, decoderSignature } from "./contratResto.js";

const NOIR = "#141214";
const ROSE = "#e7a9b4";
const OR = "#c9967a";
const CREME = "#faf6f2";
const GRIS = "#6b5d60";
const shek = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} ₪`; } // 122,50 ₪ (centimes toujours à 2 chiffres)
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
  // 4 déc. 2026, 13 h 42 : 490 en 4 fois = 4 × 122,50 (premier versement reçu : 181,50 = 122,50 + 59) ; au centime, le dernier absorbe l'arrondi
  const t = Math.max(0, Math.round((Number(total) || 0) * 100));
  if (!t) return [];
  const part = Math.floor(t / nb);
  return Array.from({ length: nb }, (_, i) => ({
    rang: i + 1,
    date: DATE_OK.test(debut) ? moisApres(debut, i) : "",
    montant: (i === nb - 1 ? t - part * (nb - 1) : part) / 100,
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
    // 4 déc. 2026, 14 h 38 (Rebecca : « la clause doit être plus claire, c'est important ») : tableau mois par mois
    // (part de la création + abonnement = total), puis l'engagement expliqué en phrases simples et numérotées.
    ...(ech.length > 1 ? [{ titre: `Paiement en ${ech.length} fois : ce que le client paie chaque mois`, lignes: [
      ...ech.map((e) => `Mois ${e.rang}${e.date ? ` — le ${fr(e.date)}` : ""} : ${shek(e.montant)} (création, versement ${e.rang}/${ech.length}) + ${shek(k.totalMensuel)} (abonnement) = ${shek(e.montant + k.totalMensuel)}`),
      `Ensuite${ech[ech.length - 1].date ? `, à partir du ${fr(moisApres(ech[ech.length - 1].date, 1))}` : ""} : ${shek(k.totalMensuel)} par mois (abonnement seul).`,
      `Total de la création : ${shek(ech.reduce((x, e) => x + e.montant, 0))}, réglé en ${ech.length} fois sans frais. La création commence à réception du premier paiement.`,
    ] }] : [{ titre: "Paiement de la création", lignes: ech.length
      ? [`Création : ${shek(ech[0].montant)}, payée en une fois${ech[0].date ? ` le ${fr(ech[0].date)}` : " à l'accord"}. La création commence à réception de ce paiement.`, `Abonnement : ${shek(k.totalMensuel)} par mois.`]
      : ["Création offerte : rien à payer pour la création."] }]),
    { titre: ech.length > 1 ? "Engagement : ce qu'il faut savoir" : "Engagement et fonctionnement", lignes: [
      // 4 déc. 2026, 13 h 55 et 14 h 38 (Rebecca) : en plusieurs fois = engagement jusqu'au dernier versement, abonnement
      // compris ; ensuite (ou si la création est payée comptant) seul l'abonnement continue, arrêt à tout moment.
      ...(ech.length > 1
        ? [
          `1. Parce que la création est payée en ${ech.length} fois, le client s'engage pour ${ech.length} mois minimum${ech[ech.length - 1].date ? `, jusqu'au ${fr(ech[ech.length - 1].date)} inclus` : ""} : les ${ech.length} paiements mensuels (création + abonnement) sont dus.`,
          `2. Si le client souhaite arrêter avant la fin de ces ${ech.length} mois, les versements restants de la création restent dus.`,
          `3. Après le ${ech.length}e paiement, la création est entièrement payée. Seul l'abonnement de ${shek(k.totalMensuel)} par mois continue, et le client peut l'arrêter à tout moment, par simple message, sans frais.`,
          "4. Quand l'abonnement s'arrête, la vitrine n'est plus affichée sur le site.",
        ]
        : sansEngagement || ech.length === 1
          ? ["Seul l'abonnement continue après la création : le client peut l'arrêter à tout moment, par simple message, sans frais.", "Quand l'abonnement s'arrête, la vitrine n'est plus affichée sur le site."]
          : [`Engagement de ${engagement} mois pour l'abonnement.`, "Quand l'abonnement s'arrête, la vitrine n'est plus affichée sur le site."]),
      "Une petite modification par mois est incluse dans l'abonnement.",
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
  return contratPdfDepuisSections({ numero: numeroContrat(k, client.nomCommercial), nomCommercial: client.nomCommercial || "", formule, date, sections: texteContrat({ k, client, grille, formule }) });
}
// 4 déc. 2026 : même PDF, à partir des sections gardées avec le contrat envoyé à signer, et avec la signature au doigt
export function contratPdfDepuisSections({ numero = "", nomCommercial = "", formule = "", date = "", sections = [], signataire = "", signature = "", signeLe = "" }) {
  const L = A4.largeur, H = A4.hauteur, m = 50;
  const pages = [[]];
  let el = pages[0];
  let y = 0;
  const nouvellePage = () => { el = []; pages.push(el); y = 60; };
  const place = (h) => { if (y + h > H - 70) nouvellePage(); };
  el.push({ t: "rect", x: 0, y: 0, w: L, h: 110, fond: NOIR });
  el.push({ t: "texte", x: m, y: 52, texte: "Rebecca Services", taille: 24, gras: true, couleur: CREME });
  el.push({ t: "texte", x: m, y: 78, texte: `Contrat Digital & Applications · n° ${numero}`, taille: 10, couleur: ROSE });
  el.push({ t: "trait", x1: 0, y1: 110, x2: L, y2: 110, couleur: OR, epaisseur: 3 });
  y = 145;
  el.push({ t: "texte", x: m, y, texte: `Formule ${formule}${date ? ` · le ${fr(date)}` : ""}`, taille: 14, gras: true, couleur: NOIR });
  y += 26;
  for (const sct of sections) {
    place(40);
    el.push({ t: "texte", x: m, y, texte: sct.titre, taille: 12, gras: true, couleur: OR });
    y += 18;
    for (const ligne of sct.lignes) for (const t of couper(ligne, 10.5, L - 2 * m)) { place(15); el.push({ t: "texte", x: m, y, texte: t, taille: 10.5, couleur: NOIR }); y += 15; }
    y += 10;
  }
  const traits = decoderSignature(signature);
  place(traits.length ? 170 : 90);
  el.push({ t: "texte", x: m, y, texte: "Pour Rebecca Services", taille: 10, gras: true, couleur: GRIS });
  el.push({ t: "texte", x: L / 2 + 10, y, texte: traits.length ? `Le client : ${signataire}` : "Le client (« Bon pour accord »)", taille: 10, gras: true, couleur: GRIS });
  el.push({ t: "texte", x: m, y: y + 18, texte: "Rebecca Perez", taille: 11, couleur: NOIR });
  if (traits.length) {
    const bx = L / 2 + 10, by = y + 8, bw = L / 2 - 10 - m, bh = bw * (SIG_H / SIG_L);
    el.push({ t: "rect", x: bx, y: by, w: bw, h: bh, bord: "#e3d6d2" });
    for (const t of traits) for (let i = 1; i < t.length; i++) el.push({ t: "trait", x1: bx + (t[i - 1][0] / SIG_L) * bw, y1: by + (t[i - 1][1] / SIG_H) * bh, x2: bx + (t[i][0] / SIG_L) * bw, y2: by + (t[i][1] / SIG_H) * bh, couleur: NOIR, epaisseur: 1.2 });
    const quand = signeLe ? new Date(signeLe).toLocaleString("fr-FR", { timeZone: "Asia/Jerusalem", dateStyle: "long", timeStyle: "short" }) : "";
    el.push({ t: "texte", x: bx, y: by + bh + 14, texte: `Signé électroniquement${quand ? ` le ${quand}` : ""}`, taille: 9, couleur: GRIS });
    y = by + bh + 30;
  } else {
    y += 50;
    el.push({ t: "trait", x1: m, y1: y, x2: L / 2 - 20, y2: y, couleur: "#cdbcb7" });
    el.push({ t: "trait", x1: L / 2 + 10, y1: y, x2: L - m, y2: y, couleur: "#cdbcb7" });
  }
  pages.forEach((p, i) => p.push({ t: "texte", x: L / 2, y: H - 30, texte: `rebeccaservices.com · page ${i + 1} / ${pages.length}`, taille: 9, couleur: OR, align: "centre" }));
  return fabriquerPdfPages({ fond: CREME, pages, titre: `Contrat Rebecca Services ${nomCommercial}` });
}

// Contrat envoyé à signer (contratsProsSignes/{code}) : tout ce qu'il faut pour l'afficher et le PDF, sans calcul
export const codeSignature = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (o) => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[o % 56]).join("");
export function contratASigner({ k, client = {}, grille = {}, formule = "", proId = "", date = "" }) {
  return {
    statut: "a_signer",
    proId: String(proId || "").slice(0, 40),
    numero: numeroContrat(k, client.nomCommercial),
    nomCommercial: String(client.nomCommercial || "").slice(0, 80),
    formule: String(formule || "").slice(0, 60),
    date: DATE_OK.test(date) ? date : "",
    contratLeMs: Number(k.leMs) || 0,
    sections: JSON.stringify(texteContrat({ k, client, grille, formule })).slice(0, 30000),
  };
}
export const lienSignature = (code) => `https://rebeccaservices.com/#/signer/${code}`;
export function messageSignature({ client = {}, code }) {
  const prenom = String(client.prenom || client.nom || "").trim().split(/\s+/)[0];
  return [
    `Bonjour${prenom ? ` ${prenom}` : ""} 🌸`,
    "Voici ton contrat Rebecca Services, avec les montants et les dates déjà remplis.",
    "Il te suffit de l'ouvrir, de le lire et de signer avec le doigt dans la case prévue :",
    lienSignature(code),
    "",
    "Tu pourras ensuite télécharger ton contrat signé. Merci !",
  ].join("\n");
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
