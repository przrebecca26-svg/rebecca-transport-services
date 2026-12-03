// NOUVEL ACCUEIL « DEUX UNIVERS » (lot P1, 27 nov. 2026, validé par Rebecca à 14h51) - logique pure, testée dans
// tests/accueilV2.test.mjs. Construit CACHÉ (#/nouvel-accueil) : l'accueil actuel reste tel quel jusqu'à l'accord de Rebecca.
//
// Deux univers bien séparés :
//  - Rebecca Services : prestations réalisées par Rebecca et son équipe (Transport & Livraison, Beauté & Bien-être,
//    Boutique & Créations, Digital & Applications) ;
//  - Partenaires : professionnels, restaurants et boutiques INDÉPENDANTS (13 catégories et leurs spécialités).
//
// Données (aucune nouvelle règle : reglages/ est lisible par tous et modifiable par Rebecca seule, règles actuelles) :
//  - reglages/accueilV2 : { json } = catégories, spécialités, classement des partenaires, mis en avant, nouveaux,
//    bannières, annonces et offres, textes des univers. Photos : pagesPhotos (règles v42), une photo par document.
// Les fiches des pros viennent de l'annuaire public (reglages/prosAnnuaire), les restaurants de reglages/vitrineRestos.

const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
const idOk = (x) => typeof x === "string" && /^[a-z0-9_-]{2,40}$/.test(x);
const photoOk = (x) => (typeof x === "string" && /^[A-Za-z0-9]{12,40}$/.test(x) ? x : "");
const lienOk = (x) => {
  const l = txt(x, 300);
  return /^(https:\/\/|#\/|\/)/.test(l) ? l : "";
};
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;

import { MOTS_RS, categorieDepuisTexte, correspond, correspondDirect, prestationDeFiche, rangRS, sansAccents, separerVille, trierAvecPriorite, villeCanon, villeCouverte } from "./recherche.js";
export { correspond, sansAccents, categorieDepuisTexte };
export const idDepuisNom = (nom) => sansAccents(nom).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "categorie";

/* ---------- Icônes (dessins fins rose poudré, choisies dans l'admin) ---------- */
export const ICONES = ["couverts", "chariot", "cle", "ciseaux", "sac", "maison", "bebe", "coeur", "mallette", "fete", "voiture", "chapeau", "grille", "etoile", "fleur", "appareil", "cadeau", "livre", "telephone", "colis", "bijou", "pinceau", "camion"];

/* ---------- Univers Rebecca Services ---------- */
// pages = identifiants de Réglages → Pages du site (ouverte / bientôt / cachée), comme l'accueil actuel
export const UNIVERS_REBECCA = [
  { id: "transport", titre: "Transport & Livraison", texte: "Trajets, aéroport, livraisons, courses et petits déménagements", image: "/icon-512.png", pages: ["coursier", "transport"] },
  { id: "beaute", titre: "Beauté & Bien-être", texte: "Ongles, coiffure, reconstruction du cheveu, minceur", image: "/brand/logo-prestige-beautys.png", pages: ["nails", "hair", "regenx", "slim"] },
  { id: "boutique", titre: "Boutique & Créations", texte: "Créations personnalisées en résine", image: "/brand/logo-epoxy.png", pages: ["epoxy"] },
  { id: "digital", titre: "Digital & Applications", texte: "Sites web et applications professionnelles", image: "/brand/logo-digital-applications.png", pages: ["digital"] },
];
// Illustrations par défaut des univers (photos déjà sur le site)
export const ILLUSTRATIONS = { transport: "/accueil/transport.jpg", beaute: "/accueil/beaute.jpg", boutique: "/accueil/boutique.jpg", digital: "/accueil/digital.jpg" };

// Prestations de Rebecca pour la recherche : mots que les clientes tapent (« coiffeuse » trouve Prestige Hair)
export const PRESTATIONS_REBECCA = [
  { id: "nails", univers: "beaute", page: "nails", nom: "Nails Prestige", texte: "Onglerie : semi-permanent, extensions, nail art", mots: "ongles onglerie manucure pedicure vernis semi permanent gel acrylique nail art beaute des mains extensions prothesiste ongulaire" },
  { id: "hair", univers: "beaute", page: "hair", nom: "Prestige Hair", texte: "Coupe, couleur, brushing, coiffure de soirée et de mariée", mots: "coiffure coiffeuse coiffeur cheveux coupe couleur brushing meches chignon mariee balayage salon" },
  { id: "regenx", univers: "beaute", page: "regenx", nom: "RegenX", texte: "Reconstruction du cheveu et du poil", mots: "cheveux poils sourcils barbe reconstruction calvitie perte de cheveux densite" },
  { id: "slim", univers: "beaute", page: "slim", nom: "Prestige Slim & Lift", texte: "Soins minceur et raffermissement", mots: "minceur amincissement silhouette raffermissement soins du corps cellulite esthetique bien etre" },
  { id: "epoxy", univers: "boutique", page: "epoxy", nom: "Boutique Epoxy", texte: "Créations personnalisées en résine", mots: "resine epoxy cadeau decoration bijoux plateau chabbat lampe boite creations personnalisees boutique" },
  { id: "digital", univers: "digital", page: "digital", nom: "Digital & Applications", texte: "Création de sites web et d'applications", mots: "site web site internet application appli creation informatique digital page professionnelle" },
];
// Mots en plus pour les services de transport et coursier (en plus de leur titre et de leur texte)
export const MOTS_SERVICES = {
  transport: "taxi chauffeur trajet voiture transport prive conduite",
  aeroport: "aeroport ben gourion vol avion transfert navette taxi chauffeur",
  livraison: "livraison livreur coursier colis cles documents enveloppe",
  courses: "courses achats supermarche epicerie commissions",
  hatan_kala: "mariage maries hatan kala voiture de mariage decoration",
  demenagement: "demenagement cartons valises transport d objets",
  ramassage: "ramassage scolaire ecole enfants gan trajet scolaire",
  attente: "mise a disposition attente accompagnement evenement chauffeur",
};

/* ---------- Les 13 catégories validées (27 nov., 14h46) ---------- */
// anciens = métiers de l'annuaire actuel (reglages/prosCategories) rangés automatiquement dans cette catégorie
// 27 nov. 2026, 15h21 (Rebecca) : ses propres prestations ne sont JAMAIS dans une catégorie partenaire ; elles restent
// dans son univers et n'apparaissent dans la recherche que dans le groupe « Rebecca Services ».
export const CATEGORIES_V2_DEFAUT = [
  { id: "restaurants", nom: "Restaurants & Traiteurs", icone: "couverts", anciens: ["traiteur"], restos: true, specialites: ["Restaurants", "Traiteurs", "Pâtisseries", "Boulangeries", "Cafés", "Sushis", "Restauration rapide"] },
  { id: "epicerie", nom: "Épicerie & Supermarché", icone: "chariot", anciens: [], specialites: ["Épiceries", "Supermarchés", "Primeurs", "Boucheries", "Produits du monde", "Boissons"] },
  { id: "travaux", nom: "Travaux & Dépannage", icone: "cle", anciens: ["travaux"], specialites: ["Plomberie", "Électricité", "Serrurerie", "Peinture", "Climatisation", "Petits travaux", "Rénovation"] },
  { id: "beaute", nom: "Beauté & Esthétique", icone: "ciseaux", anciens: ["beaute"], specialites: ["Coiffure", "Onglerie", "Esthétique", "Maquillage", "Épilation", "Cils et sourcils", "Massage"] },
  { id: "mode", nom: "Mode & Boutiques", icone: "sac", anciens: [], specialites: ["Vêtements", "Mode féminine", "Prêt-à-porter", "Maroquinerie", "Sacs", "Chaussures", "Accessoires", "Bijoux", "Perruques", "Créateurs"] }, // 3 déc. 2026 : sous-catégories Mode complétées
  { id: "maison", nom: "Maison & Entretien", icone: "maison", anciens: ["menage"], specialites: ["Ménage", "Repassage", "Nettoyage", "Jardinage", "Décoration"] },
  { id: "famille", nom: "Famille & Enfants", icone: "bebe", anciens: ["garde"], specialites: ["Garde d'enfants", "Activités enfants", "Anniversaires", "Puériculture"] },
  { id: "sante", nom: "Santé & Bien-être", icone: "coeur", anciens: ["sante"], specialites: ["Bien-être", "Sport et coaching", "Diététique", "Paramédical", "Accompagnement"] },
  { id: "services-pro", nom: "Services professionnels", icone: "mallette", anciens: [], specialites: ["Comptabilité", "Administratif", "Traduction", "Informatique", "Photographie", "Impression", "Marketing"] },
  { id: "evenementiel", nom: "Événementiel", icone: "fete", anciens: ["evenements"], specialites: ["Décoration d'événements", "Animation", "DJ et musique", "Photographe", "Location de matériel"] },
  { id: "automobile", nom: "Automobile", icone: "voiture", anciens: [], specialites: ["Garage", "Lavage auto", "Pneus", "Location", "Auto-école"] },
  { id: "formation", nom: "Formation & Éducation", icone: "chapeau", anciens: ["cours"], specialites: ["Soutien scolaire", "Langues", "Musique", "Cours particuliers", "Formations professionnelles"] },
  // 3 déc. 2026 (Rebecca) : « Conserve la catégorie Coursiers… Même si le recrutement n'est pas encore ouvert… indique « Prochainement » »
  { id: "coursiers", nom: "Coursiers", icone: "camion", anciens: ["coursiers"], prochainement: true, masquerSiVide: false, specialites: ["Livraison", "Coursier express", "Courses"] },
  { id: "autres", nom: "Autres services", icone: "grille", anciens: ["autres"], specialites: [] },
];
// Catégories ajoutées après coup : présentes même si l'accueil enregistré par Rebecca est plus ancien (placées avant « Autres »)
export const CATEGORIES_V2_GARANTIES = ["coursiers"];

const specialitesDepuis = (l) => {
  const vus = new Set();
  return (Array.isArray(l) ? l : [])
    .map((s) => (typeof s === "string" ? { nom: s } : s || {}))
    .map((s) => ({ id: idOk(s.id) ? s.id : idDepuisNom(s.nom), nom: txt(s.nom, 50), visible: s.visible !== false }))
    .filter((s) => s.nom && !vus.has(s.id) && vus.add(s.id))
    .slice(0, 40);
};
export function normaliserCategorie(c = {}) {
  return {
    id: idOk(c.id) ? c.id : idDepuisNom(c.nom),
    nom: txt(c.nom, 50) || "Catégorie",
    icone: ICONES.includes(c.icone) ? c.icone : "grille",
    photo: photoOk(c.photo),
    texte: txt(c.texte, 160),
    visible: c.visible !== false,
    masquerSiVide: c.masquerSiVide !== false,
    restos: c.restos === true,
    prochainement: c.prochainement === true,
    anciens: Array.isArray(c.anciens) ? c.anciens.filter(idOk).slice(0, 20) : [],
    specialites: specialitesDepuis(c.specialites),
  };
}
export const categoriesParDefaut = () => CATEGORIES_V2_DEFAUT.map(normaliserCategorie);

const normaliserBanniere = (b = {}) => ({
  id: idOk(b.id) ? b.id : "b" + Math.random().toString(36).slice(2, 10),
  titre: txt(b.titre, 80), texte: txt(b.texte, 200), bouton: txt(b.bouton, 30), lien: lienOk(b.lien), photo: photoOk(b.photo),
  actif: b.actif !== false, du: DATE_OK.test(b.du || "") ? b.du : "", au: DATE_OK.test(b.au || "") ? b.au : "",
});
const normaliserAnnonce = (a = {}) => ({
  id: idOk(a.id) ? a.id : "a" + Math.random().toString(36).slice(2, 10),
  type: a.type === "offre" ? "offre" : "annonce", texte: txt(a.texte, 200), lien: lienOk(a.lien),
  actif: a.actif !== false, du: DATE_OK.test(a.du || "") ? a.du : "", au: DATE_OK.test(a.au || "") ? a.au : "",
});
// clé d'un partenaire : « p:ID » pour un pro de l'annuaire, « r:ID » pour un restaurant
const cleOk = (k) => typeof k === "string" && /^[pr]:[A-Za-z0-9_-]{1,40}$/.test(k);

export const accueilVide = () => ({ categories: categoriesParDefaut(), classement: {}, misEnAvant: [], nouveaux: [], bannieres: [], annonces: [], univers: {}, prioriteRS: [], publie: false });
export function lireAccueil(json) {
  let v = null;
  try {
    v = typeof json === "string" ? JSON.parse(json) : json;
  } catch {
    v = null;
  }
  if (!v || typeof v !== "object") return accueilVide();
  const vus = new Set();
  const categories = Array.isArray(v.categories) && v.categories.length ? v.categories.map(normaliserCategorie).filter((c) => !vus.has(c.id) && vus.add(c.id)).slice(0, 30) : categoriesParDefaut();
  for (const id of CATEGORIES_V2_GARANTIES) {
    if (categories.some((c) => c.id === id)) continue;
    const iAutres = categories.findIndex((c) => c.id === "autres");
    categories.splice(iAutres < 0 ? categories.length : iAutres, 0, normaliserCategorie(CATEGORIES_V2_DEFAUT.find((c) => c.id === id)));
  }
  const ids = new Set(categories.map((c) => c.id));
  const classement = {};
  for (const [k, x] of Object.entries(v.classement && typeof v.classement === "object" ? v.classement : {})) {
    if (!cleOk(k) || !x) continue;
    classement[k] = { cats: (Array.isArray(x.cats) ? x.cats : []).filter((c) => ids.has(c)).slice(0, 5), specs: (Array.isArray(x.specs) ? x.specs : []).filter(idOk).slice(0, 12) };
  }
  const univers = {};
  for (const u of UNIVERS_REBECCA) {
    const x = (v.univers || {})[u.id] || {};
    univers[u.id] = { titre: txt(x.titre, 50), texte: txt(x.texte, 160), photo: photoOk(x.photo) };
  }
  return {
    categories,
    classement,
    misEnAvant: [...new Set((Array.isArray(v.misEnAvant) ? v.misEnAvant : []).filter(cleOk))].slice(0, 12),
    nouveaux: [...new Set((Array.isArray(v.nouveaux) ? v.nouveaux : []).filter(cleOk))].slice(0, 12),
    bannieres: (Array.isArray(v.bannieres) ? v.bannieres : []).map(normaliserBanniere).slice(0, 8),
    annonces: (Array.isArray(v.annonces) ? v.annonces : []).map(normaliserAnnonce).slice(0, 10),
    univers,
    prioriteRS: [...new Set((Array.isArray(v.prioriteRS) ? v.prioriteRS : []).filter((k) => typeof k === "string" && /^(p:[A-Za-z0-9_-]{1,40}|x:(nails|hair|regenx|slim|epoxy|digital)|s:transport)$/.test(k)))].slice(0, 40),
    publie: v.publie === true,
  };
}
export const texteUnivers = (config, id) => {
  const u = UNIVERS_REBECCA.find((x) => x.id === id) || UNIVERS_REBECCA[0];
  const p = (config && config.univers && config.univers[id]) || {};
  return { ...u, titre: p.titre || u.titre, texte: p.texte || u.texte, photo: p.photo || "", illustration: ILLUSTRATIONS[id] };
};

/* ---------- Dates : bannières et annonces programmées ---------- */
export const enCours = (x, jour) => x.actif && (!x.du || x.du <= jour) && (!x.au || x.au >= jour);
export const bannieresActives = (config, jour) => (config.bannieres || []).filter((b) => enCours(b, jour) && (b.titre || b.photo));
export const annoncesActives = (config, jour) => (config.annonces || []).filter((a) => enCours(a, jour) && a.texte);

/* ---------- Partenaires : pros (annuaire public) + restaurants (vitrine) ---------- */
// Zone par défaut de mes activités quand leur fiche n'existe pas (sinon : la ville et la zone de la fiche)
export const ZONES_RS = { nails: "Netanya et alentours", hair: "Netanya et alentours", regenx: "Netanya et alentours", slim: "Netanya et alentours", epoxy: "Netanya et alentours", digital: "Tout Israël, à distance" };
// 27 nov. 2026, 15h30 (Rebecca) : ses activités (fiches « Activité Rebecca Services ») font partie de l'annuaire, en premier
// Test / démonstration (2 déc. 2026, Rebecca) : exclus du public, des 10 places, des abonnements, du CA et des stats
export const estDemo = (x) => !!x && (x.demo === true || x.test === true || x.statut === "test" || x.statut === "demo");
export function partenairesDepuis(fiches = [], restos = []) {
  const pros = (fiches || [])
    // 2 déc. 2026 : une fiche de test ou de démonstration n'est jamais publique (ni comptée, ni dans la recherche)
    .filter((f) => f && f.id && f.nomCommercial && !estDemo(f))
    .map((f) => {
      const rs = f.activiteRS === true;
      const prestation = rs ? prestationDeFiche(f) : "";
      return {
        cle: "p:" + f.id, type: rs ? "rs" : "pro", id: f.id, nom: f.nomCommercial, metier: f.metier || "", texte: f.description || "", prestation,
        recherche: `${f.nomCommercial} ${f.metier} ${f.prestations} ${f.description}`, villes: `${f.villes || ""}, ${f.zone || ""}`,
        ancienne: f.categorie || "", verifie: f.verifie === true,
        lien: prestation ? `#/rs/${prestation}` : f.siteDigital && /^https?:|^\/p\//.test(f.siteDigital) ? f.siteDigital : `#/pros/${f.id}`,
      };
    });
  const r = (restos || [])
    .filter((x) => x && x.id && x.nom && x.visible !== false && !estDemo(x))
    .map((x) => ({
      cle: "r:" + x.id, type: "resto", id: x.id, nom: x.nom, metier: x.cuisine || "Restaurant", texte: x.description || "", prestation: "",
      recherche: `${x.nom} ${x.cuisine || ""} ${x.cacherout || ""} ${x.description || ""} restaurant`, villes: `${x.adresse || ""}, ${x.zone || ""}`,
      ancienne: "", verifie: false, lien: x.page || "#/restaurants", icone: x.icone || "🍽️",
    }));
  return [...pros, ...r];
}

// Catégories par défaut de mes activités (Rebecca peut les changer dans l'admin, onglet « Partenaires »)
const CATS_RS = { coursier: ["coursiers"], transport: ["coursiers"], nails: ["beaute"], hair: ["beaute"], regenx: ["beaute"], slim: ["beaute", "sante"], digital: ["services-pro"], epoxy: ["autres"] };
// Catégories d'un partenaire : choix de Rebecca (classement) sinon rangement automatique (ancien métier, restaurant)
export function categoriesDuPartenaire(config, p) {
  const choix = config.classement[p.cle];
  if (choix && choix.cats.length) return choix.cats;
  if (p.type === "rs" && CATS_RS[p.prestation]) return CATS_RS[p.prestation].filter((id) => config.categories.some((c) => c.id === id));
  const parAncien = config.categories.filter((c) => (p.type === "resto" ? c.restos : c.anciens.includes(p.ancienne))).map((c) => c.id).slice(0, 1);
  // 2 déc. 2026 (Rebecca : « Mode & Tendances est dans Autres alors que c'est une boutique de mode ») : un pro rangé dans
  // « Autres métiers » (ou sans métier) va automatiquement dans la catégorie que décrivent son métier et sa présentation
  if (p.type !== "resto" && (!parAncien.length || parAncien[0] === "autres")) {
    const auto = categorieDepuisTexte(`${p.nom} ${p.metier} ${p.recherche}`);
    if (auto && config.categories.some((c) => c.id === auto && c.visible !== false)) return [auto];
  }
  return parAncien;
}
// 3 déc. 2026 (feuille de route : « un pro visible dans toutes ses sous-catégories ») : mots qui rangent aussi un pro
// dans une spécialité, même si le nom exact de la spécialité n'est pas dans sa fiche (« robes femme » → Mode féminine)
export const MOTS_SPECIALITES = {
  "vetements": ["vetement", "robe", "robes", "jupe", "pantalon", "tenue", "tenues", "t-shirt", "chemise", "habit", "habits", "pret-a-porter", "pret a porter"],
  "mode-feminine": ["femme", "femmes", "feminin", "feminine", "robe", "robes", "jupe", "lingerie"],
  "pret-a-porter": ["pret a porter", "vetement", "vetements", "collection", "collections", "tenue", "tenues"],
  "maroquinerie": ["sac", "sacs", "portefeuille", "cuir", "pochette"],
  "sacs": ["sac", "pochette", "cabas"],
  "chaussures": ["chaussure", "basket", "baskets", "sandale", "sandales", "talons", "escarpins", "bottes"],
  "accessoires": ["accessoire", "ceinture", "foulard", "lunettes", "chapeau", "bijou", "bijoux", "montre"],
  "bijoux": ["bijou", "collier", "bracelet", "bague", "boucles d'oreilles", "boucles"],
  "createurs": ["createur", "creatrice", "fait main", "artisanal", "artisanale"],
  "coiffure": ["coiffeur", "coiffeuse", "cheveux", "brushing", "coupe", "barbier"],
  "onglerie": ["ongle", "ongles", "manucure", "pedicure", "nail", "gel", "vernis", "semi permanent"],
  "esthetique": ["estheticienne", "soin du visage", "soins du visage", "visage", "peau"],
  "maquillage": ["maquilleuse", "make up", "makeup"],
  "epilation": ["epilation", "cire", "laser"],
  "cils-et-sourcils": ["cils", "sourcils", "extension de cils", "rehaussement", "microblading"],
  "massage": ["massage", "masseuse", "masseur", "relaxation"],
  "patisseries": ["patisserie", "patissier", "gateau", "gateaux", "cake", "cupcakes"],
  "boulangeries": ["boulangerie", "boulanger", "pain", "viennoiserie"],
  "traiteurs": ["traiteur", "buffet", "evenement", "plateaux"],
  "sushis": ["sushi", "maki", "japonais"],
  "menage": ["menage", "femme de menage", "nettoyage"],
  "photographe": ["photo", "photographe", "photographie", "shooting"],
  "photographie": ["photo", "photographe", "shooting"],
  "soutien-scolaire": ["soutien", "devoirs", "cours"],
};
// Spécialités : choix de Rebecca, sinon celles qui apparaissent dans son métier ou ses prestations
export function specialitesDuPartenaire(config, p, categorie) {
  const choix = config.classement[p.cle];
  const specs = categorie ? categorie.specialites : config.categories.flatMap((c) => c.specialites);
  if (choix && choix.specs.length) return specs.filter((s) => choix.specs.includes(s.id)).map((s) => s.id);
  const texte = `${p.metier} ${p.recherche}`;
  return specs.filter((s) => correspond(s.nom, texte) || (MOTS_SPECIALITES[s.id] || []).some((m) => correspond(m, texte))).map((s) => s.id);
}
export function partenairesDeCategorie(config, partenaires, categorieId, { specialite = "", ville = "" } = {}) {
  const c = config.categories.find((x) => x.id === categorieId);
  if (!c) return [];
  const l = partenaires.filter((p) => categoriesDuPartenaire(config, p).includes(categorieId)).filter((p) => !specialite || specialitesDuPartenaire(config, p, c).includes(specialite)).filter((p) => villeOk(p, ville));
  return trier(config, l);
}
const villeOk = (p, ville) => !ville || villeCouverte(ville, p.villes);
// Mes activités d'abord (dans mon ordre), puis les partenaires mis en avant, vérifiés, par nom
const trier = (config, l) => trierAvecPriorite(l, { priorite: config.prioriteRS, estRS: (p) => p.type === "rs", cle: (p) => p.cle, prestation: (p) => p.prestation, avant: (p) => config.misEnAvant.includes(p.cle), verifie: (p) => p.verifie, nom: (p) => p.nom });

// Compteur affiché sur les tuiles (2 déc. 2026, Rebecca) : seulement les VRAIS partenaires publiés (ni mes activités, ni les démos)
export const nombrePartenairesReels = (config, partenaires) => Object.fromEntries(config.categories.map((c) => [c.id, partenaires.filter((p) => p.type !== "rs" && categoriesDuPartenaire(config, p).includes(c.id)).length]));
export const nombreParCategorie = (config, partenaires) => Object.fromEntries(config.categories.map((c) => [c.id, partenaires.filter((p) => categoriesDuPartenaire(config, p).includes(c.id)).length]));
// Catégories montrées aux clientes : visibles, et non vides (sauf si Rebecca a décoché « masquer si vide »).
// Seuls les PARTENAIRES comptent : les prestations de Rebecca ne remplissent jamais une catégorie partenaire.
// 3 déc. 2026 (Rebecca) : Restaurants & Traiteurs, priorité commerciale, reste toujours sur l'accueil, même vide
// (comme Coursiers, affichée « Prochainement »). Une catégorie que Rebecca cache (visible: false) reste cachée.
export const CATEGORIES_TOUJOURS_AFFICHEES = ["restaurants", "coursiers"];
export function categoriesAffichees(config, partenaires) {
  const n = nombreParCategorie(config, partenaires);
  return config.categories.filter((c) => c.visible && (n[c.id] > 0 || !c.masquerSiVide || CATEGORIES_TOUJOURS_AFFICHEES.includes(c.id)));
}
export const specialitesAffichees = (config, partenaires, categorie) => categorie.specialites.filter((s) => s.visible && (partenaires.some((p) => categoriesDuPartenaire(config, p).includes(categorie.id) && specialitesDuPartenaire(config, p, categorie).includes(s.id)) || !categorie.masquerSiVide));
// Mises en avant : partenaires seulement (mes activités sont déjà toujours en premier)
export const misEnAvantListe = (config, partenaires) => config.misEnAvant.map((k) => partenaires.find((p) => p.cle === k && p.type !== "rs")).filter(Boolean);
export const nouveauxListe = (config, partenaires) => config.nouveaux.map((k) => partenaires.find((p) => p.cle === k && p.type !== "rs")).filter(Boolean);
export const villesDesPartenaires = (partenaires) => {
  const m = new Map();
  for (const p of partenaires) for (const v of String(p.villes).split(/[,;/]/)) {
    const n = v.trim();
    if (n && n.length < 30 && !/\d/.test(n) && !m.has(sansAccents(n))) m.set(sansAccents(n), n);
  }
  return [...m.values()].sort((a, b) => a.localeCompare(b, "fr"));
};

/* ---------- Recherche générale ---------- */
// 27 nov. 2026, 15h30 (Rebecca) : mes activités qui correspondent (métier, ville, zone) TOUJOURS en premier, dans mon
// ordre ; puis les partenaires (mis en avant compris). Ville tapée dans la recherche reconnue (« ongles natania »).
export function rechercher(texte, { config, partenaires = [], services = [], visible = () => true, ville = "" } = {}) {
  const vide = { rebecca: [], partenaires: [], categories: [], specialites: [], ville: "" };
  const sep = separerVille(texte, partenaires.flatMap((p) => String(p.villes).split(/[,;/]/)));
  const v = ville || sep.ville;
  const t = ville ? sansAccents(texte) : sep.reste;
  if (t.length < 2 && !v) return vide;
  const ok = (cible) => !t || correspond(t, cible);
  const fichesRS = partenaires.filter((p) => p.type === "rs");
  const rebecca = [
    ...services.filter((s) => visible(s.activite)).filter((s) => ok(`${s.titre} ${s.texte} ${MOTS_SERVICES[s.id] || ""}`))
      .map((s, i) => ({ type: "service", id: s.id, nom: s.titre, texte: s.texte, univers: "transport", rang: (t && !correspondDirect(t, `${s.titre} ${s.texte}`) ? 1000 : 0) + rangRS(config.prioriteRS, "s:transport") + i / 100 })),
    ...PRESTATIONS_REBECCA.filter((p) => visible(p.page)).map((p) => ({ p, f: fichesRS.find((x) => x.prestation === p.id) }))
      .filter(({ p, f }) => ok(`${p.nom} ${p.texte} ${p.mots} ${MOTS_RS[p.id] || ""} ${f ? f.recherche : ""}`) && villeCouverte(v, f ? f.villes : ZONES_RS[p.id]))
      .map(({ p, f }) => ({ type: "prestation", id: p.id, nom: p.nom, texte: p.texte, univers: p.univers, rang: (t && !correspondDirect(t, `${p.nom} ${p.texte} ${f ? f.recherche : ""}`) ? 1000 : 0) + rangRS(config.prioriteRS, f ? f.cle : "x:" + p.id, p.id) })),
    // une future activité de Rebecca (fiche sans prestation connue) : trouvée et classée sans changer le code
    ...fichesRS.filter((f) => !f.prestation && ok(`${f.recherche} ${f.villes}`) && villeCouverte(v, f.villes))
      .map((f) => ({ type: "fiche", id: f.id, nom: f.nom, texte: f.metier, partenaire: f, rang: (t && !correspondDirect(t, f.recherche) ? 1000 : 0) + rangRS(config.prioriteRS, f.cle) })),
  ].sort((a, b) => a.rang - b.rang);
  const cats = config.categories.filter((c) => c.visible);
  const categories = t ? cats.filter((c) => correspond(t, c.nom) || c.specialites.some((s) => s.visible && correspond(t, s.nom))) : [];
  const specialites = t ? cats.flatMap((c) => c.specialites.filter((s) => s.visible && correspond(t, s.nom)).map((s) => ({ ...s, categorie: c.id, nomCategorie: c.nom }))) : [];
  const visibles = new Set(cats.map((c) => c.id));
  const parts = partenaires
    .filter((p) => p.type !== "rs")
    .filter((p) => categoriesDuPartenaire(config, p).some((c) => visibles.has(c)))
    .filter((p) => villeOk(p, v))
    .filter((p) => {
      if (!t) return true;
      const nomsCats = categoriesDuPartenaire(config, p).map((id) => (config.categories.find((c) => c.id === id) || {}).nom || "").join(" ");
      const specs = specialitesDuPartenaire(config, p).map((id) => (config.categories.flatMap((c) => c.specialites).find((s) => s.id === id) || {}).nom || "").join(" ");
      return correspond(t, `${p.recherche} ${nomsCats} ${specs}`);
    });
  return { rebecca, partenaires: trier(config, parts), categories, specialites, ville: v ? v.replace(/\b\w/g, (x) => x.toUpperCase()) : "" };
}
export { villeCanon };
