// PLAN DE PAIEMENT DES PROS (Vitrine, Business, Pack Pro) — 4 déc. 2026, demande de Rebecca (13 h 53)
// « Une ligne par mois : versement de la vitrine + abonnement, le total dû, le moyen, reçu ou en attente,
//   et un rappel 48 h avant avec le montant. »
// Le plan part du TARIF ACCEPTÉ (contrat figé) : échéancier de la création + abonnement mensuel.
// Un mois est « reçu » quand les paiements notés pour ce mois (champ echeance « AAAA-MM ») couvrent le total.
import { moisApres } from "./contratPro.js";

const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const arrondi = (n) => Math.round((Number(n) || 0) * 100) / 100;
const shek = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} ₪`; } // 122,50 ₪ (centimes toujours à 2 chiffres)
const fr = (d) => (d ? d.split("-").reverse().join("/") : "");

// Plan gardé dans le dossier (abonnement.plan) au moment où le client accepte le tarif
export function planDepuisContrat(k) {
  if (!k) return null;
  const creation = (k.echeancier || []).filter((e) => DATE_OK.test(e.date || "") && Number(e.montant) > 0).map((e) => ({ date: e.date, montant: arrondi(e.montant) }));
  const debut = DATE_OK.test(k.premierMoisPaye || "") ? k.premierMoisPaye : DATE_OK.test(k.debut || "") ? k.debut : "";
  return { creation, mensuel: arrondi(k.totalMensuel), debut, leMs: Number(k.leMs) || 0 };
}
export function lirePlan(p) {
  if (!p || typeof p !== "object") return null;
  const creation = (Array.isArray(p.creation) ? p.creation : []).filter((e) => e && DATE_OK.test(e.date || "") && Number(e.montant) > 0).slice(0, 12).map((e) => ({ date: e.date, montant: arrondi(e.montant) }));
  const mensuel = Math.max(0, Math.min(100000, arrondi(p.mensuel)));
  const debut = DATE_OK.test(p.debut || "") ? p.debut : "";
  if (!creation.length && !(mensuel > 0 && debut)) return null;
  return { creation, mensuel, debut, leMs: Number(p.leMs) || 0 };
}

// Engagement (4 déc. 2026, 13 h 55, Rebecca) : création payée en plusieurs fois = engagé jusqu'à la fin des versements ;
// création payée comptant = abonnement résiliable à tout moment. Renvoie la date du dernier versement (ou "").
export function finEngagement(plan) {
  const p = lirePlan(plan);
  if (!p || p.creation.length < 2) return "";
  return p.creation[p.creation.length - 1].date;
}

// Les échéances, mois par mois : création (si un versement tombe ce mois) + abonnement (à partir du début)
// horizon : nombre de mois d'abonnement affichés après le dernier versement de la création (et au moins jusqu'à aujourd'hui)
export function echeancesDuPlan(plan, aujourdhui = "", horizon = 2) {
  const p = lirePlan(plan);
  if (!p) return [];
  const parMois = new Map();
  const ajouter = (mois, date, champ, montant) => {
    const e = parMois.get(mois) || { cle: mois, date, creation: 0, abonnement: 0, rangCreation: 0 };
    if (date < e.date) e.date = date;
    e[champ] = arrondi(e[champ] + montant);
    parMois.set(mois, e);
  };
  p.creation.forEach((c, i) => { ajouter(c.date.slice(0, 7), c.date, "creation", c.montant); parMois.get(c.date.slice(0, 7)).rangCreation = i + 1; });
  if (p.mensuel > 0 && p.debut) {
    const derniere = [p.creation.length ? p.creation[p.creation.length - 1].date : p.debut, DATE_OK.test(aujourdhui) ? aujourdhui : p.debut].sort().pop();
    for (let i = 0; i < 120; i++) {
      const d = moisApres(p.debut, i);
      if (d.slice(0, 7) > moisApres(derniere, horizon).slice(0, 7)) break;
      ajouter(d.slice(0, 7), d, "abonnement", p.mensuel);
    }
  }
  return [...parMois.values()].sort((a, b) => a.cle.localeCompare(b.cle)).map((e) => ({ ...e, total: arrondi(e.creation + e.abonnement), nbVersements: p.creation.length }));
}

// État de chaque échéance d'après les paiements notés (abonnement.paiements, champ echeance)
export function etatPlan(plan, paiements = [], aujourdhui = "") {
  const ech = echeancesDuPlan(plan, aujourdhui);
  const limite = DATE_OK.test(aujourdhui) ? new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + 2 * 86400000).toISOString().slice(0, 10) : "";
  const lignes = ech.map((e) => {
    // un paiement noté sans échéance (avant le 4 déc. 2026, ou « Autre paiement ») compte pour le mois de sa date
    const recus = (paiements || []).filter((x) => x && (x.echeance || x.mois || String(x.date || "").slice(0, 7)) === e.cle);
    const recu = arrondi(recus.reduce((s, x) => s + (Number(x.montant) || 0), 0));
    let statut = "a_venir";
    if (recu + 0.001 >= e.total) statut = "recu";
    else if (DATE_OK.test(aujourdhui) && e.date < aujourdhui) statut = "en_retard";
    else if (limite && e.date <= limite) statut = "bientot";
    return { ...e, recu, reste: arrondi(Math.max(0, e.total - recu)), statut, paiements: recus };
  });
  const p = lirePlan(plan);
  const creationTotale = p ? arrondi(p.creation.reduce((s, c) => s + c.montant, 0)) : 0;
  const creationRecue = arrondi((paiements || []).filter((x) => x && x.objet === "creation").reduce((s, x) => s + (Number(x.montant) || 0), 0));
  return {
    lignes,
    creationTotale,
    creationRecue,
    creationReste: arrondi(Math.max(0, creationTotale - creationRecue)),
    enRetard: lignes.filter((l) => l.statut === "en_retard"),
    bientot: lignes.filter((l) => l.statut === "bientot"),
    prochaine: lignes.find((l) => l.statut !== "recu") || null,
    finEngagement: finEngagement(plan),
  };
}

// Lignes de paiement à noter quand Rebecca touche « ✓ Reçu » pour une échéance (création et abonnement séparés)
export function paiementsPourEcheance(e, { date, moyen, preuve = "" }) {
  const reste = arrondi(Math.max(0, e.total - (e.recu || 0)));
  if (!(reste > 0)) return [];
  // ce qui a déjà été reçu ce mois-ci compte d'abord pour l'abonnement
  const dejaAbo = Math.min(e.abonnement, e.recu || 0);
  const abo = arrondi(Math.max(0, e.abonnement - dejaAbo));
  const cre = arrondi(reste - abo);
  const base = { date, moyen, echeance: e.cle, ...(preuve ? { preuve } : {}) };
  return [
    ...(abo > 0 ? [{ ...base, montant: abo, objet: "abonnement" }] : []),
    ...(cre > 0 ? [{ ...base, montant: cre, objet: "creation" }] : []),
  ];
}

// 4 déc. 2026, 14 h 29 (Rebecca) : un paiement déjà noté (ex. 181,50 noté « abonnement ») est RÉPARTI selon l'échéancier
// de son mois — création + abonnement — sans créer un deuxième encaissement (mêmes date, moyen et preuve).
export function repartirSelonPlan(plan, paiement, paiementsDuMois = []) {
  const p = lirePlan(plan);
  if (!p || !paiement || !(Number(paiement.montant) > 0)) return null;
  const mois = paiement.echeance || paiement.mois || String(paiement.date || "").slice(0, 7);
  const e = echeancesDuPlan(p, paiement.date || "", 2).find((x) => x.cle === mois);
  if (!e) return null;
  const m = arrondi(paiement.montant);
  // ce qui est déjà noté ce mois-ci par d'autres lignes compte d'abord pour l'abonnement
  const autres = (paiementsDuMois || []).filter((x) => x !== paiement);
  const aboDeja = arrondi(autres.filter((x) => x.objet !== "creation").reduce((s, x) => s + (Number(x.montant) || 0), 0));
  const abo = arrondi(Math.max(0, Math.min(m, e.abonnement - aboDeja)));
  const cre = arrondi(m - abo);
  const base = { date: paiement.date, moyen: paiement.moyen, echeance: mois, ...(paiement.preuve ? { preuve: paiement.preuve } : {}) };
  return [...(abo > 0 ? [{ ...base, montant: abo, objet: "abonnement" }] : []), ...(cre > 0 ? [{ ...base, montant: cre, objet: "creation" }] : [])];
}
// Paiements à répartir : notés sans échéance alors qu'un échéancier existe, sur un mois qui contient de la création
export function paiementsARepartir(plan, paiements = []) {
  const p = lirePlan(plan);
  if (!p || !p.creation.length) return [];
  const moisCreation = new Set(p.creation.map((c) => c.date.slice(0, 7)));
  return (paiements || []).map((x, i) => ({ x, i })).filter(({ x }) => x && !x.echeance && moisCreation.has(x.mois || String(x.date || "").slice(0, 7)));
}
// Facilité de paiement : mensualités de la création réglées et reste à encaisser sur cette période (création + abonnement)
export function bilanFacilite(plan, paiements = [], aujourdhui = "") {
  const et = etatPlan(plan, paiements, aujourdhui);
  const p = lirePlan(plan);
  if (!p || p.creation.length < 2) return null;
  const moisCreation = new Set(p.creation.map((c) => c.date.slice(0, 7)));
  const lignes = et.lignes.filter((l) => moisCreation.has(l.cle));
  return {
    nb: p.creation.length,
    reglees: lignes.filter((l) => l.statut === "recu").length,
    reste: arrondi(lignes.reduce((s, l) => s + l.reste, 0)),
    abonnementEncaisse: arrondi((paiements || []).filter((x) => x && x.objet !== "creation").reduce((s, x) => s + (Number(x.montant) || 0), 0)),
    ensuite: p.mensuel,
  };
}

// Message WhatsApp de rappel (48 h avant, ou en retard) : montant total et détail
export function messageRappel({ prenom = "", nomCommercial = "", e, liensPaiement = {}, enRetard = false }) {
  const p = String(prenom || "").trim().split(/\s+/)[0];
  const detail = [
    e.creation > 0 ? `${e.rangCreation && e.nbVersements > 1 ? `versement ${e.rangCreation}/${e.nbVersements} de la création` : "création"} : ${shek(e.creation)}` : "",
    e.abonnement > 0 ? `abonnement du mois : ${shek(e.abonnement)}` : "",
  ].filter(Boolean);
  const moyens = [
    liensPaiement.bit ? `Bit : ${liensPaiement.bit}` : "",
    liensPaiement.paybox ? `PayBox : ${liensPaiement.paybox}` : "",
    liensPaiement.revolut ? `Revolut : ${liensPaiement.revolut}` : "",
    liensPaiement.paypal ? `PayPal : ${liensPaiement.paypal}` : "",
  ].filter(Boolean);
  const montant = e.reste !== undefined && e.reste > 0 && e.reste < e.total ? e.reste : e.total;
  return [
    `Bonjour${p ? ` ${p}` : ""} 🌸`,
    enRetard
      ? `Petit rappel : le paiement du ${fr(e.date)} pour ${nomCommercial ? `la vitrine ${nomCommercial}` : "ta vitrine"} n'est pas encore arrivé.`
      : `Petit rappel : ton prochain paiement pour ${nomCommercial ? `la vitrine ${nomCommercial}` : "ta vitrine"} est prévu le ${fr(e.date)}.`,
    `Montant à régler : ${shek(montant)}${detail.length > 1 ? ` (${detail.join(" + ")})` : detail.length ? ` (${detail[0]})` : ""}.`,
    ...(moyens.length ? ["", "Tu peux payer par :", ...moyens] : ["Bit, PayBox, Revolut, virement ou espèces, comme tu préfères."]),
    "",
    "Merci beaucoup ! Rebecca Services",
  ].join("\n");
}

// Pour l'alerte du matin (robot) : échéances non réglées dans les 2 jours ou en retard, tous dossiers
export function echeancesARelancer(dossiers = [], aujourdhui) {
  const res = [];
  for (const d of dossiers || []) {
    if (!d || d.demo || !d.abonnement || !d.abonnement.plan) continue;
    if (d.abonnement.actif === false && !(d.abonnement.plan.creation || []).length) continue;
    const et = etatPlan(d.abonnement.plan, d.abonnement.paiements || [], aujourdhui);
    for (const l of [...et.enRetard, ...et.bientot]) res.push({ proId: d.id, nom: d.nomCommercial || "", date: l.date, montant: l.reste, statut: l.statut });
  }
  return res.sort((a, b) => a.date.localeCompare(b.date));
}
export function messageEcheances(liste) {
  if (!liste.length) return null;
  const retard = liste.filter((x) => x.statut === "en_retard");
  return {
    titre: retard.length ? `💳 ${liste.length} paiement(s) de vitrine à relancer` : `💳 ${liste.length} paiement(s) de vitrine dans 48 h`,
    corps: liste.slice(0, 6).map((x) => `${x.nom || "Pro"} : ${shek(x.montant)} le ${fr(x.date)}${x.statut === "en_retard" ? " (en retard)" : ""}`).join(" · ") + ". Bouton 💬 Rappel dans son dossier.",
    tag: `echeances-${liste[0].date}`,
    lien: "/admin#/admin?onglet=pros",
  };
}
