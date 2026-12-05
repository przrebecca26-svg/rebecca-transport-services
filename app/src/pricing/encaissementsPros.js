// ENCAISSEMENTS DES PROS (Digital) — 4 déc. 2026, 16 h 59, demande de Rebecca :
// « j'ai encaissé pour le site [Beauty Lashes by Lola] : ça doit apparaître dans mon tableau de bord et le Calendrier ».
// Les paiements des pros (création du site + abonnement) sont notés dans leur dossier (abonnement.paiements) et
// n'étaient comptés nulle part ailleurs. Ici, règles pures (aucun accès internet ni base de données) :
//  - paiementsPros : chaque paiement noté = un encaissement Digital à sa date (création et abonnement à part)
//  - les fiches de démonstration ne comptent jamais
//  - echeancesPros : les échéances pas encore reçues (pour le Calendrier), avec ce qui reste à encaisser
import { lireAbonnement } from "./pros.js";
import { etatPlan } from "./planPaiement.js";

const arrondi = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dans = (date, periode) => !!date && (!periode || (date >= periode.debut && date <= periode.fin));
const garder = (d) => d && d.id && d.demo !== true;

export function paiementsPros(dossiers = []) {
  const l = [];
  for (const d of (dossiers || []).filter(garder)) {
    lireAbonnement(d.abonnement).paiements.forEach((p, i) => l.push({ cle: `${d.id}-${i}`, proId: d.id, nom: d.nomCommercial || "Pro", date: p.date, montant: p.montant, moyen: p.moyen || "", objet: p.objet }));
  }
  return l.sort((a, b) => a.date.localeCompare(b.date) || a.nom.localeCompare(b.nom));
}

export const paiementsProsPeriode = (dossiers, periode) => paiementsPros(dossiers).filter((p) => dans(p.date, periode));
export const totalPaiements = (liste) => arrondi((liste || []).reduce((s, p) => s + (Number(p.montant) || 0), 0));

// Un pro, un jour : les lignes « création » et « abonnement » du même paiement sont regroupées (181,50 = 122,50 + 59)
export function paiementsParJour(dossiers = []) {
  const m = new Map();
  for (const p of paiementsPros(dossiers)) {
    const k = `${p.date}|${p.proId}`;
    const x = m.get(k) || { cle: "pp" + k, proId: p.proId, nom: p.nom, date: p.date, montant: 0, creation: 0, abonnement: 0, moyens: [] };
    x.montant = arrondi(x.montant + p.montant);
    x[p.objet === "creation" ? "creation" : "abonnement"] = arrondi(x[p.objet === "creation" ? "creation" : "abonnement"] + p.montant);
    if (p.moyen && !x.moyens.includes(p.moyen)) x.moyens.push(p.moyen);
    m.set(k, x);
  }
  const parDate = {};
  for (const x of m.values()) (parDate[x.date] = parDate[x.date] || []).push(x);
  return parDate;
}

// Échéances pas encore reçues (en retard, dans 48 h, à venir), rangées par date : { "AAAA-MM-JJ": [ ... ] }
export function echeancesPros(dossiers = [], aujourdhui = "") {
  const parDate = {};
  for (const d of (dossiers || []).filter(garder)) {
    const ab = lireAbonnement(d.abonnement);
    if (!ab.plan) continue;
    for (const l of etatPlan(ab.plan, ab.paiements, aujourdhui).lignes) {
      if (l.statut === "recu" || !(l.reste > 0)) continue;
      (parDate[l.date] = parDate[l.date] || []).push({ cle: `ech${d.id}${l.cle}`, proId: d.id, nom: d.nomCommercial || "Pro", date: l.date, reste: l.reste, total: l.total, creation: l.creation, abonnement: l.abonnement, statut: l.statut });
    }
  }
  return parDate;
}

// Tuile « Digital & Applications » : courses Digital + paiements des pros de la période
export function tuileAvecPros(tuile, pros = []) {
  const total = totalPaiements(pros);
  if (!tuile || tuile.id !== "digital" || !(total > 0) || !tuile.chiffres) return tuile;
  const n = tuile.chiffres.prestationsTerminees;
  const ca = arrondi(tuile.chiffres.caRealise + total);
  // création + abonnement notés le même jour pour le même pro = un seul paiement
  const k = new Set(pros.map((p) => `${p.date}|${p.proId}`)).size;
  return { ...tuile, texte: `${ca.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(ca) ? 0 : 2, maximumFractionDigits: 2 })} ₪ · ${n} terminée${n > 1 ? "s" : ""} · ${k} paiement${k > 1 ? "s" : ""} pro` };
}

// 5 déc. 2026 : échéances arrivées dans la période (jusqu'à aujourd'hui) et pas encore reçues -> « Reste à encaisser »
export function echeancesARegler(dossiers = [], periode = null, aujourdhui = "") {
  const fin = periode && periode.fin && periode.fin < aujourdhui ? periode.fin : aujourdhui;
  return Object.values(echeancesPros(dossiers, aujourdhui)).flat()
    .filter((x) => x.date <= fin && (!periode || x.date >= periode.debut))
    .sort((a, b) => a.date.localeCompare(b.date));
}
