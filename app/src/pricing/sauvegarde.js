// SAUVEGARDE : fichiers d'export (copie complete + journal financier) - Rebecca Transport & Services
// Logique pure (aucun acces internet ni base de donnees) : elle se teste seule.

const SEP = ";"; // separateur des colonnes (Excel et Numbers en francais)

// Les dates Firebase (horodatages) deviennent du texte lisible ; le reste est copie tel quel.
export function nettoyer(v) {
  if (v && typeof v === "object" && typeof v.toDate === "function") {
    try {
      return v.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (Array.isArray(v)) return v.map(nettoyer);
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) o[k] = nettoyer(v[k]);
    return o;
  }
  return v;
}

// Les lettres accentuees et l'hebreu sont ecrits en \uXXXX : le fichier ne contient que des caracteres simples,
// donc aucun logiciel ne peut mal lire les accents. Une fois relu, le texte est identique.
const enAscii = (json) => json.replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

// Copie complete (format JSON) : demandes, mouvements d'argent, depenses
// 19 nov. 2026 (test C9) : « autres » = toutes les autres collections (Wolt, Répertoire, cartes cadeaux, réglages,
// coursiers...), pour que la sauvegarde manuelle soit vraiment COMPLÈTE, comme celle du dimanche.
export const COLLECTIONS_SAUVEGARDE = ["autresRevenus", "clients", "clientsAdmin", "suivi", "commandes", "paiementsDeclares", "projetsDigital", "projetsDigitalPrive", "trajetsPartages", "recharges", "creditMouvements", "avis", "promos", "codesClient", "catalogue", "reglages", "fermetures", "equipe", "vehicules", "reversements", "coursiers", "missionsCoursiers", "reglementsCoursiers", "candidaturesPartenaires", "missionsEquipe", "cartesCadeaux", "admin", "agendaJours", "creneauxOccupes", "disposEquipe", "autorisations", "activites",
  // 4 déc. 2026 (point 15) : collections ajoutées depuis le 19 nov. qui manquaient aux deux sauvegardes
  "pagesProAdmin", "pagesProVersions", "pagesPubliques", "pagesProEdition", "pagesDroits",
  "restos", "restosEtat", "contratsRestos", "avenantsResto", "menusRestos", "commandesResto",
  "assistance", "listeAttente", "codesCadeaux", "utilisationsPromo", "demandesEquipe", "suiviPartenaires",
  "prospects", "propositionsCommerciales", "commercial",
  "prosCandidatures", "prosComptes", "prosInvitations", "prosAgenda", "prosRdv", "prosCreneaux", "prosStats"];
// Sous-collections copiées document par document : assistance/{id}/messages → « assistance/messages » ({ conversation, ...message })
export const SOUS_COLLECTIONS = { assistance: "messages" };
// Volontairement hors sauvegarde : photos et fichiers (lourds ; les PDF du kit sont dans le code), pièces d'identité des
// coursiers (documentsPartenaires), positions GPS en direct, abonnements aux notifications, comptes robot, sauvegardes.
export const HORS_SAUVEGARDE = ["photosCatalogue", "pagesPhotos", "pagesApercus", "supportsCommerciaux", "documentsPartenaires", "positions", "notificationsPush", "robots", "sauvegardes"];

/* ---------- Récupérer des fiches disparues (4 déc. 2026, point 15) ----------
   À partir d'un fichier de sauvegarde (celui du dimanche ou le bouton « Sauvegarder »), on recrée SEULEMENT les fiches
   qui n'existent plus dans la base. Une fiche existante n'est JAMAIS écrasée. */
// Les deux formats de fichier → { collection: [fiches avec id] }
export function lireSauvegarde(texte) {
  let j;
  try { j = typeof texte === "string" ? JSON.parse(texte) : texte; } catch { return { erreur: "Ce fichier n'est pas une sauvegarde lisible." }; }
  if (!j || typeof j !== "object") return { erreur: "Ce fichier n'est pas une sauvegarde lisible." };
  const out = {};
  const ajouter = (nom, liste) => {
    if (!Array.isArray(liste) || nom.includes("/")) return;
    const ok = liste.filter((x) => x && typeof x === "object" && typeof x.id === "string" && x.id);
    if (ok.length) out[nom] = ok;
  };
  if (j.donnees && typeof j.donnees === "object") for (const [k, v] of Object.entries(j.donnees)) ajouter(k, v);
  else {
    for (const k of ["demandes", "mouvements", "depenses"]) ajouter(k, j[k]);
    if (j.autres && typeof j.autres === "object") for (const [k, v] of Object.entries(j.autres)) ajouter(k, v);
  }
  if (!Object.keys(out).length) return { erreur: "Aucune fiche trouvée dans ce fichier." };
  return { collections: out, date: String(j.date || j.exporteLe || "").slice(0, 10) };
}
// Fiches de la sauvegarde absentes de la base : { collection: [fiches] } (existants : { collection: Set(ids) })
export function fichesDisparues(collections, existants) {
  const out = {};
  for (const [nom, liste] of Object.entries(collections)) {
    if (HORS_SAUVEGARDE.includes(nom)) continue;
    const ids = existants[nom] || new Set();
    const manque = liste.filter((x) => !ids.has(x.id));
    if (manque.length) out[nom] = manque;
  }
  return out;
}
// Prépare une fiche pour la base : sans « id » ; les dates-heures des champs « …Le » redeviennent des horodatages
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
export function ficheAEcrire(fiche, versHorodatage) {
  const conv = (v, cle) => {
    if (typeof v === "string" && /Le$/.test(cle) && ISO.test(v)) return versHorodatage(v);
    if (Array.isArray(v)) return v.map((x) => conv(x, ""));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conv(x, k)]));
    return v;
  };
  const { id, ...reste } = fiche || {};
  return conv(reste, "");
}
export function sauvegardeJson({ demandes, mouvements, depenses, autres = null }, maintenant = new Date()) {
  const plus = autres && typeof autres === "object" ? autres : null;
  return enAscii(JSON.stringify(
    {
      application: "Rebecca Transport & Services",
      exporteLe: maintenant.toISOString(),
      nombre: { demandes: demandes.length, mouvements: mouvements.length, depenses: depenses.length, ...(plus ? Object.fromEntries(Object.entries(plus).map(([k, v]) => [k, v.length])) : {}) },
      demandes: nettoyer(demandes),
      mouvements: nettoyer(mouvements),
      depenses: nettoyer(depenses),
      ...(plus ? { autres: nettoyer(plus) } : {}),
    },
    null,
    2
  ));
}

const cellule = (v) => {
  const s = v == null ? "" : String(v);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
// Texte libre : une formule (=, +, -, @) ne doit jamais s'executer dans le tableur
const texte = (v) => {
  const s = v == null ? "" : String(v);
  return cellule(/^[=+\-@\t\r]/.test(s) ? "'" + s : s);
};
// Nombre avec virgule decimale (tableur francais)
const nombre = (n) => cellule(String(Math.round(n * 100) / 100).replace(".", ","));

const CAS = { client: "client annule", tardive: "annulation tardive", absence: "client absent", rebecca: "annulation par Rebecca" };

export const ENTETE_JOURNAL = ["Date", "Type", "Montant (₪)", "Moyen", "Catégorie", "Course", "Client", "Détail"];

// Journal financier trie par date (format CSV, pour le comptable ou un tableur)
// Montant : + = argent reçu, - = argent sorti (remboursement, dépense)
export function journalCsv({ demandes, mouvements, depenses }) {
  const parId = {};
  for (const d of demandes) parId[d.id] = d;
  const lignes = [];
  for (const m of mouvements) {
    const d = parId[m.resId];
    const course = d ? texte((d.serviceTitre || "") + " - " + (d.date || "")) : "";
    const client = d ? texte(d.nom) : "";
    let type = "";
    let montant = "";
    let detail = "";
    if (m.kind === "paiement") {
      type = "Paiement";
      montant = nombre(Number(m.montant));
    } else if (m.kind === "correction") {
      type = "Correction de paiement";
      montant = nombre(Number(m.montant));
      detail = texte(m.motif);
    } else if (m.kind === "remboursement_effectue") {
      type = "Remboursement effectué";
      montant = nombre(-Number(m.montant));
      detail = texte(m.ref);
    } else if (m.kind === "annulation") {
      type = "Annulation validée";
      detail = texte(
        (CAS[m.cas] || m.cas) + " ; gardé " + m.fraisRetenus + " ₪ ; remboursement validé " + m.remboursementValide + " ₪ ; validé par " + m.validePar + (m.motif ? " ; " + m.motif : "")
      );
    } else {
      continue;
    }
    lignes.push({ date: m.date, cols: [cellule(m.date), cellule(type), montant, texte(m.moyen), "", course, client, detail] });
  }
  for (const x of depenses) {
    const negatif = Number(x.montant) < 0;
    lignes.push({
      date: x.date,
      cols: [cellule(x.date), negatif ? "Correction de dépense" : "Dépense", nombre(-Number(x.montant)), "", texte(x.categorie), "", "", texte(x.motif)],
    });
  }
  lignes.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const tout = [ENTETE_JOURNAL.map(cellule).join(SEP), ...lignes.map((l) => l.cols.join(SEP))];
  return "\ufeff" + tout.join("\r\n") + "\r\n"; // \ufeff : accents et ₪ bien lus par Excel
}

export const nomFichier = (prefixe, dateIso, extension) => "rebecca-" + prefixe + "-" + dateIso + "." + extension;

// Nombre de jours entre deux dates "AAAA-MM-JJ" (b - a)
export function joursEntre(a, b) {
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}
