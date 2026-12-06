// PARRAINAGE DES PARTICULIERS ET FIDÉLITÉ DES RESTAURANTS (décision de Rebecca, 6 déc. 2026, 14 h 05)
// « Club Partenaires » scénario C (référence commerciale § 5), chiffres confirmés par Rebecca :
//  - Parrainage entre clientes (REMPLACE le parrainage du 17 nov.) : la filleule a 10 ₪ de réduction sur sa
//    1re prestation d'au moins 40 ₪ ; la marraine reçoit 30 ₪ de crédit quand la filleule a fait 5 prestations
//    et payé 200 ₪ ; 5 récompenses par mois au plus ; crédit valable 6 mois, sur les prestations seulement.
//  - Fidélité des restaurants et commerçants : selon les livraisons payées le mois précédent, avantage le mois
//    suivant si tout est payé à l'heure : Partner 1-9 · Silver 10-24 (−5 %) · Gold 25-49 (−8 % + créneaux
//    prioritaires) · Prestige VIP 50+ (−10 %). Non cumulable avec le palier volume : l'avantage le plus favorable.
// Rien n'est automatique : Rebecca valide chaque récompense et chaque niveau. Tout est réglable dans l'admin
// (reglages/programmesClients, même principe que le Club Partenaires, aucune règle Firebase pour les réglages).
import { cleClient } from "./clients.js";

const num = (x, def, min = 0, max = 100000) => {
  const v = Number(x);
  return Number.isFinite(v) && v >= min && v <= max ? v : def;
};
const cents = (x) => Math.round(Number(x) * 100) / 100;

export const NIVEAUX_DEFAUT = [
  { id: "partner", nom: "Partner", min: 1, remise: 0, prioritaire: false },
  { id: "silver", nom: "Silver", min: 10, remise: 5, prioritaire: false },
  { id: "gold", nom: "Gold", min: 25, remise: 8, prioritaire: true },
  { id: "vip", nom: "Prestige VIP", min: 50, remise: 10, prioritaire: true },
];
export const PROGRAMMES_DEFAUT = {
  parrainage: { actif: true, filleul: 10, minimumFilleul: 40, parrain: 30, prestations: 5, montant: 200, plafondMois: 5, validiteMois: 6 },
  fidelite: { actif: true, niveaux: NIVEAUX_DEFAUT },
};

export function lireProgrammes(o) {
  const v = o && typeof o === "object" ? o : {};
  const p = v.parrainage && typeof v.parrainage === "object" ? v.parrainage : {};
  const d = PROGRAMMES_DEFAUT.parrainage;
  const f = v.fidelite && typeof v.fidelite === "object" ? v.fidelite : {};
  const niv = Array.isArray(f.niveaux) ? f.niveaux : [];
  return {
    parrainage: {
      actif: p.actif !== false,
      filleul: num(p.filleul, d.filleul, 0, 1000),
      minimumFilleul: num(p.minimumFilleul, d.minimumFilleul, 0, 10000),
      parrain: num(p.parrain, d.parrain, 0, 1000),
      prestations: Math.round(num(p.prestations, d.prestations, 1, 100)),
      montant: num(p.montant, d.montant, 0, 100000),
      plafondMois: Math.round(num(p.plafondMois, d.plafondMois, 0, 100)),
      validiteMois: Math.round(num(p.validiteMois, d.validiteMois, 1, 60)),
    },
    fidelite: {
      actif: f.actif !== false,
      niveaux: NIVEAUX_DEFAUT.map((n) => {
        const x = niv.find((y) => y && y.id === n.id) || {};
        return { ...n, min: Math.round(num(x.min, n.min, 1, 10000)), remise: num(x.remise, n.remise, 0, 50) };
      }),
    },
  };
}

/* ---------- Parrainage des particuliers ---------- */
const deResto = (d) => !!(d && d.details && d.details.commandeResto);
const montantDe = (d) => {
  const p = typeof d.prixFinal === "number" ? d.prixFinal : typeof d.prixEstime === "number" ? d.prixEstime : 0;
  return Math.max(0, cents(p + (Number(d.ajustement) || 0)));
};
const prixDe = (d) => (typeof d.prixFinal === "number" ? d.prixFinal : typeof d.prixEstime === "number" ? d.prixEstime : null);
const memeClient = (a, b) => {
  const ca = cleClient(a), cb = cleClient(b);
  return !!ca && ca === cb;
};
const ordre = (d) => `${d.date || ""} ${d.heure || ""} ${d.id || ""}`;
const telNet = (t) => String(t || "").replace(/\D/g, "").replace(/^972/, "0").slice(-9);

// Prestations terminées de la filleule (toutes activités de Rebecca, hors livraisons des restaurants)
export function prestationsDe(d, demandes = []) {
  const l = (demandes || []).filter((x) => x && !deResto(x) && x.statut === "terminee" && memeClient(x, d));
  return { nombre: l.length, montant: cents(l.reduce((s, x) => s + montantDe(x), 0)) };
}
const moisDe = (j) => String(j || "").slice(0, 7);
export function ajouterMois(jour, n) {
  const [a, m, j] = String(jour).split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  const dernier = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(j, dernier)).padStart(2, "0")}`;
}

// État du parrainage pour la demande d'une filleule (d.details.parrain = identifiant de la marraine)
export function etatParrainage({ d, demandes = [], marraine = null, reglages, aujourdhui }) {
  const r = (reglages || PROGRAMMES_DEFAUT).parrainage || PROGRAMMES_DEFAUT.parrainage;
  const parrain = d && d.details && d.details.parrain;
  if (!parrain) return null;
  const tels = [marraine && marraine.telephone, marraine && marraine.tel].map(telNet).filter(Boolean);
  const auto = parrain === d.uid || (tels.length > 0 && tels.includes(telNet(d.telephone)));
  const siennes = (demandes || []).filter((x) => x && !deResto(x) && memeClient(x, d));
  const p = prestationsDe(d, demandes);
  const recompenseDonnee = siennes.find((x) => x.parrainageOffertLe) || (d.parrainageOffertLe ? d : null);
  const ceMois = moisDe(aujourdhui);
  const donneesCeMois = (demandes || []).filter((x) => x && x.details && x.details.parrain === parrain && moisDe(x.parrainageOffertLe) === ceMois).length;
  const plafondAtteint = r.plafondMois > 0 && donneesCeMois >= r.plafondMois;
  const conditions = p.nombre >= r.prestations && p.montant >= r.montant;
  // Réduction de la filleule : sur sa 1re prestation d'au moins X ₪ (une seule fois)
  const reductionDejaFaite = siennes.find((x) => x.reductionFilleul);
  const avant = siennes.filter((x) => x.id !== d.id && x.statut === "terminee" && ordre(x) < ordre(d)).length;
  const prix = prixDe(d);
  const reduction = {
    deja: !!reductionDejaFaite,
    ici: !!d.reductionFilleul,
    possible: r.actif && !auto && !reductionDejaFaite && avant === 0 && prix != null && prix >= r.minimumFilleul && !["refusee", "annulee"].includes(d.statut),
    montant: r.filleul,
  };
  return {
    parrain,
    auto,
    prestations: p,
    manque: { prestations: Math.max(0, r.prestations - p.nombre), montant: Math.max(0, cents(r.montant - p.montant)) },
    recompense: {
      donneeLe: recompenseDonnee ? recompenseDonnee.parrainageOffertLe : "",
      prete: r.actif && !auto && !recompenseDonnee && conditions && !plafondAtteint,
      plafondAtteint: !recompenseDonnee && conditions && plafondAtteint,
      montant: r.parrain,
      expireLe: aujourdhui ? ajouterMois(aujourdhui, r.validiteMois) : "",
    },
    reduction,
    reglages: r,
  };
}
// Réduction de la filleule à enregistrer sur la demande (le prix est diminué, rien d'autre ne change)
export function champsReductionFilleul(d, montant) {
  const deja = Number(d.ajustement) || 0;
  return { ajustement: cents(deja - Math.abs(Number(montant) || 0)), reductionFilleul: cents(Math.abs(Number(montant) || 0)) };
}
export const texteParrainageClient = (r) =>
  `Partagez votre lien : votre amie a ${r.filleul} ₪ de réduction sur sa 1re prestation (dès ${r.minimumFilleul} ₪), et vous recevez ${r.parrain} ₪ de crédit quand elle a fait ${r.prestations} prestations (${r.montant} ₪ payés). Crédit valable ${r.validiteMois} mois, sur les prestations, jamais en espèces.`;

/* ---------- Fidélité des restaurants et commerçants ---------- */
export const moisPrecedent = (jour) => moisDe(ajouterMois(`${moisDe(jour)}-01`, -1));
// Livraisons du restaurant (clé de son lien) terminées pendant le mois « AAAA-MM »
export function livraisonsDuMois(demandes = [], cle, mois) {
  return (demandes || []).filter((d) => d && d.details && d.details.commandeResto && (!cle || d.details.commandeResto.cle === cle) && d.statut === "terminee" && moisDe(d.date) === mois).length;
}
export function niveauPour(n, reglages) {
  const niv = ((reglages || PROGRAMMES_DEFAUT).fidelite || PROGRAMMES_DEFAUT.fidelite).niveaux || NIVEAUX_DEFAUT;
  let r = null;
  for (const x of [...niv].sort((a, b) => a.min - b.min)) if (n >= x.min) r = x;
  return r;
}
// Fidélité validée par Rebecca pour un mois : { mois, niveau, remise, prioritaire }
export function fideliteValidee(niveau, mois) {
  if (!niveau || !/^\d{4}-\d{2}$/.test(mois || "")) return null;
  return { mois, niveau: niveau.id, remise: num(niveau.remise, 0, 0, 50), prioritaire: !!niveau.prioritaire };
}
// La fidélité s'applique-t-elle ce jour-là ?
export const fideliteDuJour = (resto, jour) => {
  const f = resto && resto.fidelite;
  return f && f.mois === moisDe(jour) && Number(f.remise) > 0 ? f : null;
};
// Prix avec la fidélité : base × (1 − remise), jamais plus cher que le prix déjà calculé (palier volume compris)
export function prixAvecFidelite(prixCalcule, prixBase, resto, jour) {
  if (prixCalcule == null) return prixCalcule;
  const f = fideliteDuJour(resto, jour);
  if (!f || prixBase == null) return prixCalcule;
  return cents(Math.min(prixCalcule, prixBase * (1 - Number(f.remise) / 100)));
}
export const nomNiveau = (id, reglages) => ((((reglages || PROGRAMMES_DEFAUT).fidelite || {}).niveaux || NIVEAUX_DEFAUT).find((n) => n.id === id) || {}).nom || id;
