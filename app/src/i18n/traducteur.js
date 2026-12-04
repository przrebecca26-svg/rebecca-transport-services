// VERSION HÉBRAÏQUE DU SITE (4 déc. 2026, liste finale point 4) — traduction à l'affichage.
// Principe : les pages publiques restent écrites en français ; quand la cliente choisit l'hébreu, chaque texte affiché
// qui figure dans le dictionnaire (i18n/he.js) est remplacé par sa traduction, et la page passe de droite à gauche.
// Un texte absent du dictionnaire reste en français (jamais de page cassée). L'administration n'est jamais traduite
// (zones .theme-sombre et [data-notrad]) ; les textes écrits par les pros et les clientes ne sont pas touchés.
// Tout est réversible : le texte français d'origine est gardé et remis quand on revient au français.

export const normaliser = (s) => String(s || "").replace(/\s+/g, " ").trim();
const ATTRIBUTS = ["placeholder", "aria-label", "title", "alt"];
const EXCLUS = "script,style,textarea,code,pre,[data-notrad]";
// pour les attributs (placeholder, aria-label…), les champs de saisie sont traduits aussi
const EXCLUS_ATTR = "[data-notrad]";
// l'administration (.theme-sombre) n'est jamais traduite, sauf l'espace des pros, marqué [data-trad]
const horsAdmin = (el) => !(el && el.closest && el.closest(".theme-sombre") && !el.closest("[data-trad]"));

// Cherche la traduction d'un texte : exact, puis motifs (nombres, prix, prénoms…)
export function traduireTexte(texte, dict, motifs = []) {
  const n = normaliser(texte);
  if (!n || !/[A-Za-zÀ-ÿ]/.test(n)) return null;
  if (Object.prototype.hasOwnProperty.call(dict, n)) return dict[n];
  for (const [re, f] of motifs) {
    const m = re.exec(n);
    if (!m) continue;
    // motif sans traduction = libellé suivi de « * » (champ obligatoire) : on traduit le libellé
    if (f == null) { const t = traduireTexte(m[1], dict, motifs); if (t != null) return `${t} *`; continue; }
    return typeof f === "function" ? f(...m) : n.replace(re, f);
  }
  return null;
}
// Garde les espaces du début et de la fin (« Bonjour » + nom : l'espace compte)
export function avecEspaces(original, traduit) {
  const debut = /^\s*/.exec(original)[0], fin = /\s*$/.exec(original)[0];
  return `${debut ? " " : ""}${traduit}${fin && original.trim() ? " " : ""}`;
}

export function creerTraducteur(dict, motifs = []) {
  const origines = new WeakMap(); // nœud → texte français d'origine
  const attrsOrig = new WeakMap(); // élément → { attribut: valeur française }
  let actif = false;
  let observateur = null;
  let enAttente = false;
  const exclu = (el) => !!(el && el.closest && el.closest(EXCLUS)) || !horsAdmin(el);
  const traduireNoeud = (t) => {
    if (exclu(t.parentElement)) return;
    const courant = t.nodeValue;
    // si React a remis un texte français différent, on repart de lui
    const base = origines.has(t) && courant === origines.get(t).traduit ? origines.get(t).fr : courant;
    const tr = traduireTexte(base, dict, motifs);
    if (tr == null) return;
    const nouveau = avecEspaces(base, tr);
    origines.set(t, { fr: base, traduit: nouveau });
    if (t.nodeValue !== nouveau) t.nodeValue = nouveau;
  };
  const traduireAttributs = (el) => {
    if ((el.closest && el.closest(EXCLUS_ATTR)) || !horsAdmin(el)) return;
    for (const a of ATTRIBUTS) {
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a);
      const memo = attrsOrig.get(el) || {};
      const base = memo[a] && v === memo[a].traduit ? memo[a].fr : v;
      const tr = traduireTexte(base, dict, motifs);
      if (tr == null) continue;
      memo[a] = { fr: base, traduit: tr };
      attrsOrig.set(el, memo);
      if (v !== tr) el.setAttribute(a, tr);
    }
  };
  const parcourir = (racine) => {
    if (!racine) return;
    if (racine.nodeType === 3) return traduireNoeud(racine);
    if (racine.nodeType !== 1 || (racine.closest && racine.closest(EXCLUS_ATTR))) return;
    traduireAttributs(racine);
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n = w.nextNode();
    while (n) {
      if (n.nodeType === 3) traduireNoeud(n);
      else traduireAttributs(n);
      n = w.nextNode();
    }
  };
  const restaurer = (racine) => {
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n = w.nextNode();
    while (n) {
      if (n.nodeType === 3 && origines.has(n) && n.nodeValue === origines.get(n).traduit) n.nodeValue = origines.get(n).fr;
      if (n.nodeType === 1 && attrsOrig.has(n)) for (const [a, o] of Object.entries(attrsOrig.get(n))) if (n.getAttribute(a) === o.traduit) n.setAttribute(a, o.fr);
      n = w.nextNode();
    }
  };
  return {
    demarrer(racine = document.body) {
      if (actif) return;
      actif = true;
      parcourir(racine);
      observateur = new MutationObserver((liste) => {
        if (enAttente) return;
        enAttente = true;
        // regroupe les changements d'un même rendu React
        requestAnimationFrame(() => {
          enAttente = false;
          for (const m of liste) {
            if (m.type === "characterData") traduireNoeud(m.target);
            else if (m.type === "attributes") traduireAttributs(m.target);
            else m.addedNodes.forEach(parcourir);
          }
          parcourir(racine); // filet de sécurité : léger, le dictionnaire est une table
        });
      });
      observateur.observe(racine, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
    },
    arreter(racine = document.body) {
      if (!actif) return;
      actif = false;
      if (observateur) observateur.disconnect();
      restaurer(racine);
    },
    get actif() { return actif; },
  };
}
