// CLUB PARTENAIRES REBECCA SERVICES (décision de Rebecca, 3 déc. 2026, 17 h 48) - logique pure, testée dans tests/club.test.mjs
// Adhésion gratuite pour les professionnels du réseau. But : qu'ils recommandent Rebecca Services et développent le réseau.
// Récompenses de lancement (toutes réglables dans l'admin, avec le programme activable ou désactivable) :
//  - 5 nouveaux professionnels référencés gratuitement et VALIDÉS : 7 jours de mise en avant dans l'annuaire ;
//  - parrainage d'un pro qui souscrit Vitrine : 50 ₪ de crédit ; Business : 100 ₪ ; Pack Pro : 100 ₪.
// Crédits utilisables sur les abonnements, modules, prestations Digital et options de visibilité ; ni remboursables,
// ni convertibles en espèces. Formules payantes : récompense seulement après encaissement effectif, sans annulation
// ni remboursement. Toute récompense passe par la validation de Rebecca (jamais automatique).
//
// Données (aucune nouvelle règle Firebase) :
//  - reglages/clubPartenaires : réglages publics du programme (actif, montants, conditions, validité) ;
//  - admin/clubPartenaires    : registre privé (récompenses validées / utilisées / annulées, crédits utilisés, journal) ;
//  - prosComptes/{uid}.club   : résumé du pro, écrit par Rebecca, lu par CE pro seulement (son tableau de bord).
//  - dossier du filleul : champ `parrain` (code reçu par le lien ou saisi à l'inscription).

const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const num = (x, def, min = 0, max = 100000) => {
  const v = Number(x);
  return Number.isFinite(v) && v >= min && v <= max ? v : def;
};

export const FORMULES_PAYANTES_CLUB = ["vitrine", "business", "packpro"];
export const NOMS_FORMULES_CLUB = { vitrine: "Vitrine", business: "Business", packpro: "Pack Pro" };
export const STATUTS_RECOMPENSE = { en_attente: "En attente", validee: "Validée", utilisee: "Utilisée", annulee: "Annulée", expiree: "Expirée" };

export const CONDITIONS_CLUB_DEFAUT = [
  "Adhésion gratuite, réservée aux professionnels référencés dans l'annuaire Rebecca Services.",
  "Chaque professionnel a un code et un lien de parrainage personnels.",
  "Un parrainage compte quand le nouveau professionnel s'inscrit avec votre code ou votre lien, et que son dossier est validé par Rebecca Services.",
  "Formules Vitrine, Business et Pack Pro : la récompense est validée après l'encaissement effectif de la formule, sans annulation ni remboursement.",
  "Les crédits sont utilisables sur les abonnements, les modules, les prestations Digital et les options de visibilité professionnelle.",
  "Les crédits ne sont ni remboursables ni convertibles en espèces.",
  "L'autoparrainage, les doublons et les faux comptes sont exclus ; toute récompense est vérifiée et validée par Rebecca Services.",
  "Rebecca Services peut modifier, suspendre ou arrêter le programme ; les récompenses déjà validées restent acquises jusqu'à leur date de fin.",
];

export const REGLAGES_CLUB_DEFAUT = {
  actif: true,
  palierNombre: 5, // nouveaux pros référencés gratuitement et validés…
  palierJours: 7, // …= jours de mise en avant dans l'annuaire
  recompenses: { vitrine: 50, business: 100, packpro: 100 }, // crédit en ₪ par filleul qui souscrit (après encaissement)
  validiteMois: 12, // durée de validité d'une récompense validée (crédit ou mise en avant à activer)
  conditions: CONDITIONS_CLUB_DEFAUT,
};

export function lireReglagesClub(o) {
  const v = o && typeof o === "object" ? o : {};
  const r = v.recompenses && typeof v.recompenses === "object" ? v.recompenses : {};
  const conditions = Array.isArray(v.conditions) ? v.conditions.map((x) => txt(x, 400)).filter(Boolean).slice(0, 20) : [];
  return {
    actif: v.actif !== false,
    palierNombre: Math.round(num(v.palierNombre, REGLAGES_CLUB_DEFAUT.palierNombre, 1, 100)),
    palierJours: Math.round(num(v.palierJours, REGLAGES_CLUB_DEFAUT.palierJours, 0, 365)),
    recompenses: Object.fromEntries(FORMULES_PAYANTES_CLUB.map((f) => [f, Math.round(num(r[f], REGLAGES_CLUB_DEFAUT.recompenses[f], 0, 100000))])),
    validiteMois: Math.round(num(v.validiteMois, REGLAGES_CLUB_DEFAUT.validiteMois, 1, 120)),
    conditions: conditions.length ? conditions : CONDITIONS_CLUB_DEFAUT,
  };
}
// Formulaire de l'admin (textes) -> réglages vérifiés
export function validerReglagesClub(f) {
  const n = (x) => (String(x ?? "").trim() === "" ? NaN : Number(String(x).replace(",", ".")));
  const palierNombre = n(f.palierNombre), palierJours = n(f.palierJours), validiteMois = n(f.validiteMois);
  if (!(Number.isInteger(palierNombre) && palierNombre >= 1 && palierNombre <= 100)) return { erreur: "Nombre de professionnels : de 1 à 100." };
  if (!(Number.isInteger(palierJours) && palierJours >= 0 && palierJours <= 365)) return { erreur: "Jours de mise en avant : de 0 à 365." };
  if (!(Number.isInteger(validiteMois) && validiteMois >= 1 && validiteMois <= 120)) return { erreur: "Validité : de 1 à 120 mois." };
  const recompenses = {};
  for (const k of FORMULES_PAYANTES_CLUB) {
    const v = n((f.recompenses || {})[k]);
    if (!(v >= 0 && v <= 100000)) return { erreur: `Crédit ${NOMS_FORMULES_CLUB[k]} invalide.` };
    recompenses[k] = Math.round(v);
  }
  const conditions = String(f.conditionsTexte ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
  if (!conditions.length) return { erreur: "Écris au moins une condition." };
  return { erreur: "", reglages: lireReglagesClub({ actif: f.actif !== false, palierNombre, palierJours, recompenses, validiteMois, conditions }) };
}

/* ---------- Code et lien de parrainage ---------- */
// Code stable tiré de l'identifiant du dossier (« RS » + 6 caractères), sans lettres ambiguës. Jamais deux fois le même
// pour deux dossiers différents dans la liste : verifierCodes() le contrôle (test).
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function codeParrainage(proId) {
  const s = String(proId || "");
  if (!s) return "";
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0;
    h2 = Math.imul(h2 ^ s.charCodeAt(i), 2246822519) >>> 0;
  }
  let x = (BigInt(h1) << 32n) | BigInt(h2), c = "";
  for (let i = 0; i < 6; i++) { c += ALPHA[Number(x % 32n)]; x /= 32n; }
  return "RS" + c;
}
export const normaliserCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
export const codeValide = (c) => /^RS[A-Z2-9]{6}$/.test(normaliserCode(c));
export const lienParrainage = (code, origine = "https://rebeccaservices.com") => `${origine}/#/pro?parrain=${normaliserCode(code)}`;
// Lecture du code dans l'adresse (#/pro?parrain=RSXXXXXX ou ?parrain=… avant le #)
export function lireCodeAdresse(hash = "", search = "") {
  const m = `${search} ${hash}`.match(/[?&]parrain=([A-Za-z0-9-]{4,16})/);
  const c = m ? normaliserCode(m[1]) : "";
  return codeValide(c) ? c : "";
}
export function messagePartageClub(nom, code) {
  return `Bonjour ! Je fais partie du réseau de professionnels partenaires de Rebecca Services (rebeccaservices.com). L'inscription dans l'annuaire est gratuite et validée par Rebecca : ta fiche est vue par ses clientes partout en Israël. Inscris-toi avec mon lien (ou mon code ${normaliserCode(code)}) :\n${lienParrainage(code)}${nom ? `\n${nom}` : ""}`;
}

/* ---------- Contrôles : autoparrainage, doublons, faux comptes ---------- */
const chiffres = (x) => String(x || "").replace(/\D/g, "");
const finTel = (x) => chiffres(x).slice(-9);
function identites(d) {
  const ids = new Set();
  for (const t of [d.telephone, d.whatsapp]) if (finTel(t).length >= 8) ids.add("t:" + finTel(t));
  if (/@/.test(d.email || "")) ids.add("e:" + String(d.email).trim().toLowerCase());
  if (/@/.test(d.compteEmail || "")) ids.add("e:" + String(d.compteEmail).trim().toLowerCase());
  if (chiffres(d.osek).length >= 6) ids.add("o:" + chiffres(d.osek));
  return ids;
}
const communs = (a, b) => [...a].some((x) => b.has(x));

/* ---------- Détection des récompenses (rien n'est attribué sans la validation de Rebecca) ---------- */
// dossiers : dossiers normalisés (privés) ; renvoie { parrains: Map(id -> {dossier, code, filleuls, recompenses}), recompenses, alertes }
export function analyserClub(dossiers = [], reglagesBruts = {}, registreBrut = {}, aujourdhui = "") {
  const R = lireReglagesClub(reglagesBruts);
  const reg = lireRegistre(registreBrut);
  const tous = (dossiers || []).filter((d) => d && d.id);
  const parCode = new Map();
  for (const d of tous) if (!d.demo && !d.activiteRS) parCode.set(codeParrainage(d.id), d); // mes propres activités ne parrainent pas
  const idents = new Map(tous.map((d) => [d.id, identites(d)]));
  const alertes = [];
  const filleulsDe = new Map();
  const vus = []; // filleuls déjà comptés (doublons entre eux)
  for (const f of [...tous].sort((a, b) => (a.creeLeMs || 0) - (b.creeLeMs || 0))) {
    const code = normaliserCode(f.parrain);
    if (!code || f.demo) continue;
    const p = parCode.get(code);
    let refus = "";
    if (!p) refus = "code inconnu";
    else if (p.id === f.id) refus = "autoparrainage";
    else if (communs(idents.get(p.id), idents.get(f.id))) refus = "autoparrainage (même téléphone, e-mail ou osek que le parrain)";
    else if (p.statut !== "accepte") refus = "parrain pas (ou plus) validé dans l'annuaire";
    else {
      const autre = tous.find((x) => x.id !== f.id && x.id !== p.id && communs(idents.get(x.id), idents.get(f.id)) && (x.creeLeMs || 0) <= (f.creeLeMs || 0));
      if (autre) refus = `doublon de « ${autre.nomCommercial || autre.id} » (même téléphone, e-mail ou osek)`;
      else if (vus.some((v) => communs(idents.get(v), idents.get(f.id)))) refus = "doublon d'un autre filleul";
    }
    if (refus) {
      alertes.push({ filleulId: f.id, nom: f.nomCommercial, code, parrainId: p ? p.id : "", motif: refus });
      if (!p) continue;
    }
    vus.push(f.id);
    if (!filleulsDe.has(p.id)) filleulsDe.set(p.id, []);
    filleulsDe.get(p.id).push({ dossier: f, refus });
  }
  const recompenses = [];
  const parrains = new Map();
  for (const [pid, liste] of filleulsDe) {
    const p = tous.find((x) => x.id === pid);
    const ok = liste.filter((x) => !x.refus);
    // Palier : X pros référencés gratuitement et validés (formule Référencement, dossier accepté)
    const valides = ok.filter((x) => x.dossier.statut === "accepte" && (x.dossier.formule || "referencement") === "referencement");
    const paliers = Math.floor(valides.length / R.palierNombre);
    for (let k = 1; k <= paliers; k++) {
      const groupe = valides.slice((k - 1) * R.palierNombre, k * R.palierNombre).map((x) => x.dossier.id);
      recompenses.push({ id: `${pid}:ref:${k}`, type: "miseEnAvant", parrainId: pid, jours: R.palierJours, filleuls: groupe, libelle: `${R.palierNombre} professionnels référencés et validés : ${R.palierJours} jours de mise en avant` });
    }
    // Formules payantes : après encaissement effectif (au moins un paiement de l'abonnement noté par Rebecca)
    for (const x of ok) {
      const d = x.dossier;
      if (!FORMULES_PAYANTES_CLUB.includes(d.formule)) continue;
      const paiements = (d.abonnement && d.abonnement.paiements) || [];
      const encaisse = paiements.reduce((s, y) => s + (Number(y.montant) || 0), 0) > 0;
      recompenses.push({ id: `${pid}:abo:${d.id}`, type: "credit", parrainId: pid, filleulId: d.id, formule: d.formule, montant: R.recompenses[d.formule], encaisse, actifFilleul: d.statut === "accepte",
        libelle: `Parrainage de ${d.nomCommercial || "un professionnel"} (${NOMS_FORMULES_CLUB[d.formule]}) : ${R.recompenses[d.formule]} ₪ de crédit` });
    }
    parrains.set(pid, { dossier: p, code: codeParrainage(pid), filleuls: liste });
  }
  // État de chaque récompense : registre de Rebecca d'abord, sinon « en attente » (détectée, à valider)
  const etat = recompenses.map((x) => {
    const r = reg.recompenses[x.id];
    if (r) return { ...x, ...r, detectee: true };
    const pret = x.type === "credit" ? x.encaisse && x.actifFilleul : true;
    return { ...x, statut: "en_attente", pret: R.actif && pret, attente: !R.actif ? "programme en pause" : x.type === "credit" && !x.encaisse ? "en attente de l'encaissement" : x.type === "credit" && !x.actifFilleul ? "dossier du filleul pas validé" : "" };
  });
  // Récompenses du registre qui ne sont plus détectées (filleul supprimé, formule changée…) : gardées, signalées
  for (const [id, r] of Object.entries(reg.recompenses)) {
    if (!etat.some((x) => x.id === id)) etat.push({ ...r, id, detectee: false });
  }
  const credits = calculerCredits(etat, reg.utilisations, aujourdhui);
  return { reglages: R, registre: reg, parrains, recompenses: credits.recompenses, soldes: credits.soldes, alertes };
}

/* ---------- Registre de Rebecca ---------- */
export function lireRegistre(o) {
  const v = o && typeof o === "object" ? o : {};
  const recompenses = {};
  for (const [id, r] of Object.entries(v.recompenses && typeof v.recompenses === "object" ? v.recompenses : {})) {
    if (!r || !["validee", "utilisee", "annulee"].includes(r.statut)) continue;
    recompenses[txt(id, 80)] = {
      statut: r.statut, type: r.type === "miseEnAvant" ? "miseEnAvant" : "credit", parrainId: txt(r.parrainId, 30), filleulId: txt(r.filleulId, 30),
      montant: Math.max(0, Math.round(Number(r.montant) || 0)), jours: Math.max(0, Math.round(Number(r.jours) || 0)), libelle: txt(r.libelle, 200),
      valideeLe: DATE_OK.test(r.valideeLe || "") ? r.valideeLe : "", expireLe: DATE_OK.test(r.expireLe || "") ? r.expireLe : "",
      annuleeLe: DATE_OK.test(r.annuleeLe || "") ? r.annuleeLe : "", motif: txt(r.motif, 200),
      activeeDu: DATE_OK.test(r.activeeDu || "") ? r.activeeDu : "", activeeAu: DATE_OK.test(r.activeeAu || "") ? r.activeeAu : "",
    };
  }
  const utilisations = (Array.isArray(v.utilisations) ? v.utilisations : []).filter((u) => u && DATE_OK.test(u.date || "") && Number(u.montant) > 0)
    .slice(0, 500).map((u) => ({ id: txt(u.id, 40), parrainId: txt(u.parrainId, 30), date: u.date, montant: Math.round(Number(u.montant) * 100) / 100, objet: txt(u.objet, 120) }));
  const journal = (Array.isArray(v.journal) ? v.journal : []).filter((j) => j && typeof j.texte === "string").slice(-400)
    .map((j) => ({ date: DATE_OK.test(j.date || "") ? j.date : "", parrainId: txt(j.parrainId, 30), texte: txt(j.texte, 240) }));
  return { recompenses, utilisations, journal };
}
const ajouterMois = (date, n) => {
  const [a, m, j] = date.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, Math.min(j, 28)));
  return d.toISOString().slice(0, 10);
};
const ajouterJours = (date, n) => new Date(Date.parse(date + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const journaliser = (reg, date, parrainId, texte) => ({ ...reg, journal: [...reg.journal, { date, parrainId, texte }].slice(-400) });

// Rebecca valide une récompense détectée (crédit : seulement après encaissement)
export function validerRecompense(registreBrut, rec, reglagesBruts, aujourdhui) {
  const reg = lireRegistre(registreBrut), R = lireReglagesClub(reglagesBruts);
  if (!rec || reg.recompenses[rec.id]) return { erreur: "Récompense déjà traitée." };
  if (rec.type === "credit" && !rec.encaisse) return { erreur: "La formule du filleul n'est pas encore encaissée." };
  if (rec.type === "credit" && !rec.actifFilleul) return { erreur: "Le dossier du filleul n'est pas validé." };
  const r = { statut: "validee", type: rec.type, parrainId: rec.parrainId, filleulId: rec.filleulId || "", montant: rec.montant || 0, jours: rec.jours || 0, libelle: rec.libelle, valideeLe: aujourdhui, expireLe: ajouterMois(aujourdhui, R.validiteMois) };
  const out = { ...reg, recompenses: { ...reg.recompenses, [rec.id]: r } };
  return { erreur: "", registre: journaliser(out, aujourdhui, rec.parrainId, `Récompense validée : ${rec.libelle}`) };
}
export function annulerRecompense(registreBrut, rec, motif, aujourdhui) {
  const reg = lireRegistre(registreBrut);
  if (!txt(motif, 200)) return { erreur: "Indique le motif (annulation, remboursement, doublon…)." };
  const avant = reg.recompenses[rec.id];
  if (avant && avant.statut === "utilisee") return { erreur: "Récompense déjà utilisée : annulation impossible." };
  const r = { ...(avant || { type: rec.type, parrainId: rec.parrainId, filleulId: rec.filleulId || "", montant: rec.montant || 0, jours: rec.jours || 0, libelle: rec.libelle }), statut: "annulee", annuleeLe: aujourdhui, motif: txt(motif, 200) };
  const out = { ...reg, recompenses: { ...reg.recompenses, [rec.id]: r } };
  return { erreur: "", registre: journaliser(out, aujourdhui, rec.parrainId, `Récompense annulée (${txt(motif, 120)}) : ${rec.libelle}`) };
}
// Mise en avant : Rebecca l'active à la date choisie ; renvoie aussi la date de fin à reporter dans le dossier du parrain
export function activerMiseEnAvant(registreBrut, rec, du, aujourdhui) {
  const reg = lireRegistre(registreBrut);
  const r = reg.recompenses[rec.id];
  if (!r || r.statut !== "validee" || r.type !== "miseEnAvant") return { erreur: "Valide d'abord cette récompense." };
  if (!DATE_OK.test(du || "")) return { erreur: "Choisis le premier jour." };
  if (r.expireLe && du > r.expireLe) return { erreur: "Récompense expirée à cette date." };
  const au = ajouterJours(du, Math.max(1, r.jours) - 1);
  const out = { ...reg, recompenses: { ...reg.recompenses, [rec.id]: { ...r, statut: "utilisee", activeeDu: du, activeeAu: au } } };
  return { erreur: "", au, registre: journaliser(out, aujourdhui, r.parrainId, `Mise en avant dans l'annuaire du ${du.split("-").reverse().join("/")} au ${au.split("-").reverse().join("/")}`) };
}
// Crédit utilisé (abonnement, module, prestation Digital, option de visibilité) : jamais plus que le solde
export const OBJETS_CREDIT = ["Abonnement", "Module", "Prestation Digital", "Option de visibilité"];
export function utiliserCredit(registreBrut, parrainId, montant, objet, aujourdhui, solde) {
  const reg = lireRegistre(registreBrut);
  const m = Math.round(Number(String(montant).replace(",", ".")) * 100) / 100;
  if (!(m > 0)) return { erreur: "Montant invalide." };
  if (m > (solde || 0) + 0.001) return { erreur: `Solde insuffisant (${solde || 0} ₪ disponibles).` };
  if (!OBJETS_CREDIT.includes(objet)) return { erreur: "Choisis sur quoi le crédit est utilisé." };
  const u = { id: `u${Date.now().toString(36)}${reg.utilisations.length}`, parrainId, date: aujourdhui, montant: m, objet };
  const out = { ...reg, utilisations: [...reg.utilisations, u] };
  return { erreur: "", registre: journaliser(out, aujourdhui, parrainId, `Crédit utilisé : ${m} ₪ (${objet})`) };
}

// Crédits : chaque utilisation consomme d'abord la récompense validée la plus ancienne. Une récompense entièrement
// consommée passe « utilisée » ; un reste non utilisé à la date de fin est perdu (« expirée »).
export function calculerCredits(recompenses, utilisations, aujourdhui) {
  const soldes = {};
  const out = recompenses.map((r) => ({ ...r }));
  const parParrain = new Map();
  for (const r of out) {
    if (r.type !== "credit" || !["validee", "utilisee"].includes(r.statut)) continue;
    r.reste = r.montant;
    if (!parParrain.has(r.parrainId)) parParrain.set(r.parrainId, []);
    parParrain.get(r.parrainId).push(r);
  }
  for (const [pid, l] of parParrain) {
    l.sort((a, b) => (a.valideeLe || "").localeCompare(b.valideeLe || "") || a.id.localeCompare(b.id));
    for (const u of utilisations.filter((x) => x.parrainId === pid).sort((a, b) => a.date.localeCompare(b.date))) {
      let m = u.montant;
      for (const r of l) {
        if (m <= 0) break;
        if (r.expireLe && u.date > r.expireLe) continue;
        const pris = Math.min(r.reste, m);
        r.reste -= pris;
        m -= pris;
      }
    }
    let s = 0;
    for (const r of l) {
      r.reste = Math.round(r.reste * 100) / 100;
      if (r.reste <= 0) r.statut = "utilisee";
      else if (r.expireLe && aujourdhui > r.expireLe) r.statut = "expiree";
      else { r.statut = "validee"; s += r.reste; }
    }
    soldes[pid] = Math.round(s * 100) / 100;
  }
  for (const r of out) if (r.type === "miseEnAvant" && r.statut === "validee" && r.expireLe && aujourdhui > r.expireLe) r.statut = "expiree";
  return { recompenses: out, soldes };
}

/* ---------- Résumé pour l'espace du pro (ce qu'il a le droit de voir) ---------- */
// Jamais de données privées d'un autre pro : un filleul en attente reste anonyme ; un filleul validé = son nom commercial public.
export function resumePro(analyse, proId, aujourdhui) {
  const R = analyse.reglages;
  const p = analyse.parrains.get(proId);
  const filleuls = (p ? p.filleuls : []).map(({ dossier: d, refus }) => ({
    nom: refus ? "Parrainage" : d.statut === "accepte" ? d.nomCommercial || "Professionnel" : "Professionnel en cours de validation",
    etat: refus ? "non retenu" : d.statut === "accepte" ? (FORMULES_PAYANTES_CLUB.includes(d.formule) ? `validé · ${NOMS_FORMULES_CLUB[d.formule]}` : "validé · référencement gratuit") : d.statut === "refuse" ? "non retenu" : "inscription en cours de validation",
    depuis: d.creeLeMs ? new Date(d.creeLeMs).toISOString().slice(0, 10) : "",
  }));
  const recompenses = analyse.recompenses.filter((r) => r.parrainId === proId).map((r) => ({
    id: r.id, libelle: r.libelle, statut: r.statut, type: r.type, montant: r.montant || 0, jours: r.jours || 0, reste: r.reste ?? null,
    valideeLe: r.valideeLe || "", expireLe: r.expireLe || "", activeeDu: r.activeeDu || "", activeeAu: r.activeeAu || "", attente: r.attente || "",
  }));
  const valides = (p ? p.filleuls : []).filter((x) => !x.refus && x.dossier.statut === "accepte" && (x.dossier.formule || "referencement") === "referencement").length;
  return {
    actif: R.actif, code: codeParrainage(proId), lien: lienParrainage(codeParrainage(proId)),
    solde: analyse.soldes[proId] || 0, filleuls, recompenses,
    prochainPalier: { valides: valides % R.palierNombre, sur: R.palierNombre, jours: R.palierJours },
    baremes: { ...R.recompenses }, validiteMois: R.validiteMois, conditions: R.conditions,
    historique: analyse.registre.journal.filter((j) => j.parrainId === proId).slice(-30).reverse(),
    utilisations: analyse.registre.utilisations.filter((u) => u.parrainId === proId).slice(-30).reverse().map((u) => ({ date: u.date, montant: u.montant, objet: u.objet })),
    majLe: aujourdhui,
  };
}
export function lireResumePro(json) {
  try {
    const o = typeof json === "string" ? JSON.parse(json) : json;
    return o && typeof o === "object" && o.code ? o : null;
  } catch {
    return null;
  }
}
// Récompenses validées depuis la dernière visite (notification dans l'espace du pro)
export const nouvellesRecompenses = (resume, vues = []) => ((resume && resume.recompenses) || []).filter((r) => ["validee", "utilisee"].includes(r.statut) && r.valideeLe && !vues.includes(r.id));
export function messageRecompense(nom, rec) {
  return `Bonjour ${nom || ""} ! Bonne nouvelle du Club Partenaires Rebecca Services : ${rec.libelle}. ${rec.type === "credit" ? "Ce crédit est utilisable sur vos abonnements, modules, prestations Digital et options de visibilité (non remboursable, non convertible en espèces)." : "Dites-moi à partir de quel jour vous souhaitez votre mise en avant dans l'annuaire."} Retrouvez le détail dans votre espace professionnel. Merci pour votre confiance !`;
}

/* ---------- Présentation commerciale du Club ---------- */
export function presentationClub(reglagesBruts) {
  const R = lireReglagesClub(reglagesBruts);
  return {
    titre: "Club Partenaires Rebecca Services",
    accroche: "Recommandez Rebecca Services aux professionnels que vous connaissez, et soyez récompensé.",
    points: [
      "Adhésion gratuite pour tous les professionnels du réseau.",
      `${R.palierNombre} nouveaux professionnels référencés gratuitement et validés = ${R.palierJours} jours de mise en avant dans l'annuaire.`,
      `Un professionnel parrainé souscrit Vitrine = ${R.recompenses.vitrine} ₪ de crédit ; Business = ${R.recompenses.business} ₪ ; Pack Pro = ${R.recompenses.packpro} ₪.`,
      "Votre code et votre lien personnels, à partager en un clic sur WhatsApp.",
      "Un tableau de bord dans votre espace professionnel : vos filleuls, vos récompenses, votre solde.",
    ],
    lignes: [
      { libelle: "Adhésion", valeur: "gratuite" },
      { libelle: `${R.palierNombre} nouveaux professionnels référencés gratuitement et validés`, valeur: `${R.palierJours} jours de mise en avant dans l'annuaire` },
      ...FORMULES_PAYANTES_CLUB.map((f) => ({ libelle: `Parrainage d'un professionnel qui souscrit ${NOMS_FORMULES_CLUB[f]}`, valeur: `${R.recompenses[f]} ₪ de crédit` })),
    ],
    conditions: R.conditions,
    validite: `Récompenses valables ${R.validiteMois} mois après leur validation.`,
  };
}
