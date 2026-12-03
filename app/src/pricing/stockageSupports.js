// STOCKAGE DES SUPPORTS COMMERCIAUX (3 décembre 2026, validé par Rebecca à 12h29-12h30 : forfait gratuit gardé)
// Solution provisoire sans Firebase Storage : chaque fichier est découpé en morceaux de moins de 1 Mo, enregistrés dans la
// collection supportsCommerciaux (règles v43 : Rebecca seule, lecture ET écriture ; aucun client ni partenaire n'y accède).
//   index            : la liste des documents (sans aucune donnée de fichier)
//   config           : catégories créées par Rebecca, imports en cours (pour le nettoyage)
//   c_<id>_<n>       : morceau n du fichier <id> (texte base64)
//   m_<id>           : miniature (image réduite) pour l'affichage en vignettes
// Migration future vers Firebase Storage : chaque entrée garde stockage = "firestore" ; il suffira de recopier les
// morceaux dans Storage et de passer stockage à "storage" (catégories, favoris, archives et versions restent dans l'index).

export const TAILLE_MORCEAU = 700000; // caractères base64 par morceau (un document Firestore fait 1 Mo au plus)
export const TAILLE_MAX_FICHIER = 25 * 1024 * 1024; // 25 Mo par fichier, après compression
// Firestore gratuit = 1 Go pour TOUT le site. Les supports commerciaux ont leur propre plafond : le reste du site
// (réservations, commandes, inscriptions) garde toujours au moins 400 Mo.
export const CAPACITE_FIRESTORE = 1024 * 1024 * 1024;
export const PLAFOND_SUPPORTS = 600 * 1024 * 1024;
export const SEUILS_ALERTE = [50, 70, 80];

export const nombreMorceaux = (tailleBase64) => Math.max(1, Math.ceil(tailleBase64 / TAILLE_MORCEAU));
export function decouper(base64) {
  const l = [];
  for (let i = 0; i < base64.length; i += TAILLE_MORCEAU) l.push(base64.slice(i, i + TAILLE_MORCEAU));
  return l.length ? l : [""];
}
export const idMorceau = (id, n) => `c_${id}_${n}`;
// Place occupée dans Firestore par un document (texte base64 ≈ 4/3 des octets, + miniature + marge par document)
export const placeOccupee = (d) => Math.ceil((Number(d.octets) || 0) * 4 / 3) + (Number(d.octetsMiniature) || 0) + 2048 * ((Number(d.morceaux) || 1) + 1);

// Compteur : place des supports, pourcentage de leur plafond, alerte atteinte, et ce qu'un nouveau fichier ajouterait
export function compteurStockage(index, ajout = 0) {
  const utilise = (index || []).filter((d) => d.stockage !== "site").reduce((s, d) => s + placeOccupee(d), 0);
  const pct = Math.round(((utilise + ajout) / PLAFOND_SUPPORTS) * 1000) / 10;
  const alerte = [...SEUILS_ALERTE].reverse().find((s) => pct >= s) || 0;
  return { utilise, plafond: PLAFOND_SUPPORTS, pct, alerte, libre: Math.max(0, PLAFOND_SUPPORTS - utilise), possible: utilise + ajout <= PLAFOND_SUPPORTS, partFirestore: Math.round((utilise / CAPACITE_FIRESTORE) * 1000) / 10 };
}
export const enMo = (o) => `${(o / (1024 * 1024)).toFixed(o < 10 * 1024 * 1024 ? 1 : 0)} Mo`;

// Estimation des coûts (tarifs publics Google indicatifs, décembre 2026) : gratuit dans les quotas actuels
export function estimationCouts(index, consultationsParJour = 20) {
  const c = compteurStockage(index);
  const lecturesParJour = consultationsParJour * Math.max(1, Math.round((index || []).reduce((s, d) => s + (d.morceaux || 1), 0) / Math.max(1, (index || []).length)));
  return {
    stockage: c.utilise <= CAPACITE_FIRESTORE ? "0 ₪ (dans le 1 Go gratuit)" : "au-delà du gratuit : forfait payant nécessaire",
    lectures: lecturesParJour <= 50000 ? `≈ ${lecturesParJour} lectures par jour sur 50 000 gratuites : 0 ₪` : "au-delà des lectures gratuites",
    note: "Les documents déjà ouverts sont gardés sur le téléphone : une deuxième consultation ne relit rien.",
  };
}

// Empreinte d'un fichier (SHA-256) : doublons et contrôle d'intégrité après reconstitution
export async function empreinte(octets) {
  const h = await crypto.subtle.digest("SHA-256", octets);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const doublon = (index, hash) => (hash ? (index || []).find((d) => (d.hash === hash || d.hashSource === hash) && !d.supprime) || null : null);

// Imports interrompus : un import est noté dans config avant l'envoi des morceaux et retiré à la fin.
// Au bout de 15 minutes, un import encore noté et absent de l'index est nettoyé (ses morceaux sont supprimés).
export function importsANettoyer(enCours, index, maintenantMs = Date.now()) {
  const ids = new Set((index || []).map((d) => d.id));
  return (enCours || []).filter((x) => x && x.id && !ids.has(x.id) && maintenantMs - (Number(x.debutMs) || 0) > 15 * 60 * 1000);
}
