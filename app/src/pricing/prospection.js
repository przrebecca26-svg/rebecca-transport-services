// PROSPECTION COMMERCIALE (admin, Rebecca seule) - reconstruction du 3 decembre 2026.
// Cahier des charges (section 9 quint.) : fiche prospect, historique des echanges, formule et offre proposees, statut,
// relances a J+3 et J+10 hors Chabbat et fetes, rendez-vous, contrat signe, conversion en partenaire sans ressaisie,
// statistiques, liste des professionnels inscrits gratuitement avec leurs centres d'interet.
// Stockage : collection « prospects » (regles v43 : Rebecca seule), un document par prospect { json, majLe }.
// Aucun prix n'est fixe ici : le montant eventuel est saisi par Rebecca, prospect par prospect.
import { FORMULES_PRO, INTERETS_PRO, libelleFormule, libellesInterets, normaliserDossier, nouvelIdPro } from "./pros.js";
import { nomsJourSacre } from "./calendrier.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const txt = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
export const ajouterJours = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const STATUTS_PROSPECT = [
  { v: "a_contacter", l: "À contacter" },
  { v: "contacte", l: "Contacté" },
  { v: "proposition", l: "Proposition envoyée" },
  { v: "rdv", l: "Rendez-vous prévu" },
  { v: "signe", l: "Signé" },
  { v: "perdu", l: "Pas intéressé" },
];
export const libelleStatutProspect = (v) => (STATUTS_PROSPECT.find((s) => s.v === v) || STATUTS_PROSPECT[0]).l;
export const STATUTS_CLOS = ["signe", "perdu"];

export const SOURCES_PROSPECT = [
  { v: "inscrit", l: "Inscrit gratuit dans l'annuaire" },
  { v: "terrain", l: "Démarchage sur le terrain" },
  { v: "whatsapp", l: "Groupe WhatsApp ou réseaux" },
  { v: "recommandation", l: "Recommandation" },
  { v: "autre", l: "Autre" },
];
export const libelleSource = (v) => (SOURCES_PROSPECT.find((s) => s.v === v) || SOURCES_PROSPECT[4]).l;

export const TYPES_ECHANGE = [
  { v: "appel", l: "📞 Appel" },
  { v: "whatsapp", l: "💬 WhatsApp" },
  { v: "visite", l: "🚶 Visite" },
  { v: "email", l: "✉️ E-mail" },
  { v: "instagram", l: "📸 Instagram" },
  { v: "facebook", l: "📘 Facebook" },
  { v: "relance", l: "🔔 Relance" },
  { v: "note", l: "📝 Note" },
];
export const libelleEchange = (v) => (TYPES_ECHANGE.find((t) => t.v === v) || TYPES_ECHANGE[5]).l;
// Ce qui compte comme un premier contact (une note n'en est pas un)
const CONTACTS = ["appel", "whatsapp", "visite", "email", "instagram", "facebook", "relance"];

// Relances : J+3 puis J+10 apres le premier contact (decision du cahier des charges, 3 dec. 2026)
export const DELAIS_RELANCE = [3, 10];

export const prospectVide = () => ({
  id: "", nom: "", contact: "", telephone: "", email: "", ville: "", activite: "", metier: "",
  source: "terrain", proId: "", interets: [], formuleProposee: "", modules: "", offre: "", montant: null,
  statut: "a_contacter", premierContact: "", rdv: { date: "", heure: "", lieu: "" }, signeLe: "", motifPerdu: "",
  dossierCree: "", echanges: [], creeLeMs: 0, majLeMs: 0,
});
export const nouvelIdProspect = () => `q${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`.slice(0, 24);

export function normaliserProspect(p) {
  const v = { ...prospectVide(), ...(p || {}) };
  const rdv = v.rdv && typeof v.rdv === "object" ? v.rdv : {};
  const montant = v.montant === "" || v.montant == null ? null : Number(v.montant);
  return {
    id: txt(v.id, 30),
    nom: txt(v.nom, 80),
    contact: txt(v.contact, 60),
    telephone: txt(v.telephone, 20),
    email: txt(v.email, 100),
    ville: txt(v.ville, 80),
    activite: txt(v.activite, 40),
    metier: txt(v.metier, 80),
    source: SOURCES_PROSPECT.some((s) => s.v === v.source) ? v.source : "autre",
    proId: txt(v.proId, 30),
    interets: Array.isArray(v.interets) ? v.interets.filter((x) => INTERETS_PRO.some((i) => i.v === x)) : [],
    formuleProposee: FORMULES_PRO.some((f) => f.v === v.formuleProposee) ? v.formuleProposee : "",
    modules: txt(v.modules, 300),
    offre: txt(v.offre, 1000),
    montant: Number.isFinite(montant) && montant >= 0 && montant <= 100000 ? Math.round(montant * 100) / 100 : null,
    statut: STATUTS_PROSPECT.some((s) => s.v === v.statut) ? v.statut : "a_contacter",
    premierContact: DATE.test(v.premierContact || "") ? v.premierContact : "",
    rdv: { date: DATE.test(rdv.date || "") ? rdv.date : "", heure: HEURE.test(rdv.heure || "") ? rdv.heure : "", lieu: txt(rdv.lieu, 120) },
    signeLe: DATE.test(v.signeLe || "") ? v.signeLe : "",
    motifPerdu: txt(v.motifPerdu, 200),
    dossierCree: txt(v.dossierCree, 30),
    echanges: (Array.isArray(v.echanges) ? v.echanges : [])
      .filter((e) => e && DATE.test(e.date || ""))
      .map((e) => ({ date: e.date, type: TYPES_ECHANGE.some((t) => t.v === e.type) ? e.type : "note", texte: txt(e.texte, 500) }))
      .slice(0, 100),
    creeLeMs: Number(v.creeLeMs) || 0,
    majLeMs: Number(v.majLeMs) || 0,
    // 3 déc. 2026 : qui démarche (Rebecca ou Jérémy) ; les deux voient tout, pour ne jamais démarcher deux fois
    par: txt(v.par, 128) || "rebecca",
    parNom: txt(v.parNom, 60) || "Rebecca",
    modifiePar: txt(v.modifiePar, 60),
    // 4 déc. 2026 (Rebecca) : comptes Instagram / Facebook pour écrire en message privé
    instagram: compteReseau(v.instagram),
    facebook: compteReseau(v.facebook),
  };
}

export function erreursProspect(p) {
  const e = {};
  if (!txt(p.nom, 80) && !txt(p.contact, 60)) e.nom = "Le nom du commerce ou de la personne est obligatoire.";
  const tel = String(p.telephone || "").replace(/\D/g, "");
  if (p.telephone && (tel.length < 9 || tel.length > 13)) e.telephone = "Numéro de téléphone incomplet.";
  if (p.statut === "perdu" && !txt(p.motifPerdu, 200)) e.motifPerdu = "Indique pourquoi (même en deux mots).";
  if (p.statut === "rdv" && !(p.rdv && DATE.test(p.rdv.date || ""))) e.rdv = "Indique la date du rendez-vous.";
  return e;
}

// Lecture tolerante des documents Firestore { json }
export function lireProspects(docs) {
  return (docs || [])
    .map((d) => {
      try { return normaliserProspect({ ...JSON.parse(d.json || "null"), id: d.id }); } catch (x) { return null; }
    })
    .filter((p) => p && p.id);
}

/* ---------- Échanges et statut ---------- */
// Ajoute un echange ; le premier vrai contact fixe la date de depart des relances et fait passer « À contacter » à « Contacté »
export function ajouterEchange(p, { date, type, texte }, quandMs = Date.now()) {
  const e = { date: DATE.test(date || "") ? date : "", type: TYPES_ECHANGE.some((t) => t.v === type) ? type : "note", texte: txt(texte, 500) };
  if (!e.date) return p;
  const echanges = [e, ...(p.echanges || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 100);
  const contact = CONTACTS.includes(e.type);
  const premierContact = contact && (!p.premierContact || e.date < p.premierContact) ? e.date : p.premierContact;
  const statut = contact && p.statut === "a_contacter" ? "contacte" : p.statut;
  return { ...p, echanges, premierContact, statut, majLeMs: quandMs };
}

/* ---------- Relances J+3 et J+10, hors Chabbat et fêtes ---------- */
// Un jour de Chabbat ou de fete : la relance passe au premier jour suivant qui n'en est pas un
export function premierJourOuvert(date, t) {
  let d = date;
  for (let i = 0; i < 10 && nomsJourSacre(d, t).length > 0; i++) d = ajouterJours(d, 1);
  return d;
}
// Les relances prevues (J+3 et J+10 apres le premier contact), avec celles deja faites
export function relancesPrevues(p, t) {
  if (!p.premierContact) return [];
  const faites = (p.echanges || []).filter((e) => e.type === "relance" && e.date > p.premierContact).length;
  return DELAIS_RELANCE.map((j, i) => {
    const brut = ajouterJours(p.premierContact, j);
    const date = premierJourOuvert(brut, t);
    return { rang: i + 1, jours: j, date, decalee: date !== brut, faite: i < faites };
  });
}
// La prochaine relance a faire, ou null (prospect signe ou perdu, rendez-vous a venir, ou relances terminees)
export function prochaineRelance(p, aujourdhui, t) {
  if (STATUTS_CLOS.includes(p.statut)) return null;
  if (p.statut === "rdv" && p.rdv && p.rdv.date && p.rdv.date >= aujourdhui) return null;
  const r = relancesPrevues(p, t).find((x) => !x.faite);
  if (!r) return null;
  return { ...r, enRetard: r.date < aujourdhui, aujourdhui: r.date === aujourdhui, aFaire: r.date <= aujourdhui };
}
// Relances du jour et en retard, les plus anciennes d'abord
export function relancesAFaire(prospects, aujourdhui, t) {
  return (prospects || [])
    .map((p) => ({ p, r: prochaineRelance(p, aujourdhui, t) }))
    .filter((x) => x.r && x.r.aFaire)
    .sort((a, b) => a.r.date.localeCompare(b.r.date));
}
// Rendez-vous a venir (pour le Calendrier et la liste)
export const rdvAVenir = (prospects, aujourdhui) =>
  (prospects || [])
    .filter((p) => p.rdv && p.rdv.date && p.rdv.date >= aujourdhui && !STATUTS_CLOS.includes(p.statut))
    .sort((a, b) => (a.rdv.date + a.rdv.heure).localeCompare(b.rdv.date + b.rdv.heure));

/* ---------- Messages WhatsApp prêts (jamais de prix) ---------- */
export function messageRelance(p, rang = 1) {
  const qui = p.contact || p.nom;
  const pour = p.nom && p.contact ? ` pour ${p.nom}` : "";
  const sujet = p.formuleProposee ? `la formule ${libelleFormule(p.formuleProposee)}${pour}` : `ce dont nous avons parlé${pour}`;
  return rang >= 2
    ? `Bonjour ${qui}, c'est Rebecca de Rebecca Services. Je me permets de revenir vers vous une dernière fois au sujet de ${sujet}. Si le moment n'est pas idéal, aucun souci : dites-moi simplement quand je peux vous recontacter. Belle journée !`
    : `Bonjour ${qui}, c'est Rebecca de Rebecca Services. Je reviens vers vous au sujet de ${sujet}. Avez-vous eu le temps d'y réfléchir ? Je reste disponible pour répondre à vos questions.`;
}
export function messageInscrit(p) {
  const qui = p.contact || p.nom;
  const int = libellesInterets(p.interets).map((x) => x.toLowerCase());
  const interet = int.length ? ` Vous aviez indiqué être intéressé(e) par : ${int.join(", ")}.` : "";
  return `Bonjour ${qui}, c'est Rebecca de Rebecca Services. Merci pour votre inscription dans l'annuaire des professionnels.${interet} Je peux vous présenter nos formules Vitrine, Business et Pack Pro quand cela vous arrange. Quel moment vous conviendrait ?`;
}

/* ---------- Inscrits gratuits à démarcher ---------- */
// Professionnels de l'annuaire en Référencement (gratuit), hors refusés et suspendus, avec leur prospect s'il existe
export function inscritsGratuits(dossiers, prospects) {
  const parPro = new Map((prospects || []).filter((p) => p.proId).map((p) => [p.proId, p]));
  return (dossiers || [])
    .filter((d) => d.formule === "referencement" && !["refuse", "suspendu"].includes(d.statut) && !d.activiteRS)
    .map((d) => ({ dossier: d, prospect: parPro.get(d.id) || null }))
    .sort((a, b) => (b.dossier.interets.length - a.dossier.interets.length) || String(a.dossier.nomCommercial).localeCompare(String(b.dossier.nomCommercial), "fr"));
}
// Fiche prospect remplie depuis le dossier d'un inscrit : rien à ressaisir
export function prospectDepuisInscrit(d, quandMs = Date.now()) {
  return normaliserProspect({
    id: nouvelIdProspect(),
    nom: d.nomCommercial,
    contact: d.prenom,
    telephone: d.whatsapp || d.telephone,
    email: d.email,
    ville: Array.isArray(d.villes) ? d.villes.join(", ") : d.villes,
    activite: d.categorie,
    metier: d.metier,
    source: "inscrit",
    proId: d.id,
    interets: d.interets,
    statut: "a_contacter",
    creeLeMs: quandMs,
    majLeMs: quandMs,
  });
}

/* ---------- Conversion en partenaire (sans ressaisie) ---------- */
// Prospect signé sans fiche dans l'annuaire : un dossier « Brouillon » est créé avec ses informations (jamais publié tout seul :
// Rebecca le complète, vérifie l'osek pour une formule payante et l'accepte elle-même).
export function dossierDepuisProspect(p, quandMs = Date.now()) {
  return normaliserDossier({
    id: nouvelIdPro(),
    statut: "brouillon",
    actif: false,
    formule: p.formuleProposee || "referencement",
    interets: p.interets,
    nomCommercial: p.nom || p.contact,
    prenom: p.contact,
    categorie: p.activite,
    metier: p.metier,
    villes: p.ville,
    telephone: p.telephone,
    whatsapp: p.telephone,
    email: p.email,
    notePrivee: [p.offre && `Offre signée : ${p.offre}`, p.modules && `Modules : ${p.modules}`].filter(Boolean).join("\n"),
    source: "admin",
    creeLeMs: quandMs,
    majLeMs: quandMs,
    journal: [{ leMs: quandMs, texte: "Dossier créé depuis la Prospection commerciale (prospect signé)" }],
  });
}
// Ce que la conversion doit faire pour ce prospect
export function conversionPossible(p) {
  if (p.statut !== "signe") return { possible: false, raison: "Passe d'abord le prospect à « Signé »." };
  if (p.proId) return { possible: false, raison: "Ce professionnel a déjà sa fiche dans l'annuaire : change sa formule dans sa fiche (Annuaire des professionnels)." };
  if (p.dossierCree) return { possible: false, raison: "Le dossier partenaire a déjà été créé." };
  return { possible: true, raison: "" };
}

/* ---------- Statistiques ---------- */
export function statsProspection(prospects, aujourdhui, t) {
  const l = prospects || [];
  const parStatut = Object.fromEntries(STATUTS_PROSPECT.map((s) => [s.v, l.filter((p) => p.statut === s.v).length]));
  const parSource = Object.fromEntries(SOURCES_PROSPECT.map((s) => [s.v, l.filter((p) => p.source === s.v).length]));
  const parFormule = Object.fromEntries(FORMULES_PRO.map((f) => [f.v, l.filter((p) => p.formuleProposee === f.v).length]));
  const signesFormule = Object.fromEntries(FORMULES_PRO.map((f) => [f.v, l.filter((p) => p.statut === "signe" && p.formuleProposee === f.v).length]));
  const clos = parStatut.signe + parStatut.perdu;
  const mois = aujourdhui.slice(0, 7);
  return {
    total: l.length,
    enCours: l.length - clos,
    parStatut,
    parSource,
    parFormule,
    signesFormule,
    tauxSignature: clos ? Math.round((parStatut.signe / clos) * 100) : null,
    signesCeMois: l.filter((p) => p.statut === "signe" && p.signeLe.startsWith(mois)).length,
    relancesAFaire: relancesAFaire(l, aujourdhui, t).length,
    relancesEnRetard: relancesAFaire(l, aujourdhui, t).filter((x) => x.r.enRetard).length,
    rdvAVenir: rdvAVenir(l, aujourdhui).length,
    montantSigne: Math.round(l.filter((p) => p.statut === "signe" && p.montant != null).reduce((s, p) => s + p.montant, 0) * 100) / 100,
  };
}

/* ---------- Recherche et filtres ---------- */
const sansAccent = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function filtrerProspects(prospects, { statut = "", source = "", texte = "" } = {}) {
  const q = sansAccent(texte).trim();
  return (prospects || [])
    .filter((p) => (!statut || (statut === "ouverts" ? !STATUTS_CLOS.includes(p.statut) : p.statut === statut)))
    .filter((p) => !source || p.source === source)
    .filter((p) => !q || sansAccent([p.nom, p.contact, p.telephone, p.ville, p.metier].join(" ")).includes(q))
    .sort((a, b) => (b.majLeMs || 0) - (a.majLeMs || 0));
}

/* ---------- Notification du matin (robot, 7h) ---------- */
// Une ou deux lignes ajoutées à « Ta journée » : relances à faire et rendez-vous de prospection du jour. "" si rien.
export function ligneMatinProspection(prospects, aujourdhui, t) {
  const r = relancesAFaire(prospects, aujourdhui, t);
  const retard = r.filter((x) => x.r.enRetard).length;
  const rdv = rdvAVenir(prospects, aujourdhui).filter((p) => p.rdv.date === aujourdhui);
  const l = [];
  if (r.length) l.push(`🎯 ${r.length} relance${r.length > 1 ? "s" : ""} de prospection à faire${retard ? ` (dont ${retard} en retard)` : ""}`);
  for (const p of rdv.slice(0, 3)) l.push(`🎯 ${p.rdv.heure || "Aujourd'hui"} : rendez-vous avec ${p.nom || p.contact}`);
  return l.join("\n");
}

/* ---------- 3 déc. 2026 : travail à deux (Rebecca et Jérémy) sans démarcher deux fois la même personne ---------- */
const chiffresP = (x) => String(x || "").replace(/\D/g, "").slice(-9);
const motsP = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Prospects ou pros déjà connus qui ressemblent à celui-ci (même téléphone, même e-mail ou même nom dans la même ville)
export function doublonsProspect(p, prospects = [], fiches = []) {
  const tel = chiffresP(p.telephone), mail = String(p.email || "").trim().toLowerCase(), nom = motsP(p.nom || p.contact), ville = motsP(p.ville);
  const pareil = (x) => (tel.length >= 8 && chiffresP(x.telephone || x.whatsapp) === tel)
    || (mail && String(x.email || "").trim().toLowerCase() === mail)
    || (nom.length >= 3 && motsP(x.nom || x.nomCommercial || x.contact) === nom && (!ville || !motsP(x.ville || x.villes) || motsP(x.ville || x.villes).includes(ville)));
  return [
    ...prospects.filter((x) => x.id !== p.id && pareil(x)).map((x) => ({ type: "prospect", id: x.id, nom: x.nom || x.contact, par: x.parNom || "Rebecca", statut: x.statut })),
    ...fiches.filter((x) => x.id !== p.proId && pareil(x)).map((x) => ({ type: "pro", id: x.id, nom: x.nomCommercial, statut: x.statut })),
  ];
}
export const filtrerParAuteur = (prospects, par) => (!par ? prospects : prospects.filter((p) => (p.par || "rebecca") === par));
// Liens à envoyer à un prospect (inscription gratuite, pages partenaires)
export const LIENS_PROSPECTION = [
  { v: "pros", l: "Inscription gratuite à l'annuaire (professionnels)", lien: "https://rebeccaservices.com/#/pro" },
  { v: "restos", l: "Restaurants : devenir partenaire livraison", lien: "https://rebeccaservices.com/#/restaurant-partenaire" },
  { v: "annuaire", l: "Voir l'annuaire des professionnels", lien: "https://rebeccaservices.com/#/pros" },
  { v: "site", l: "Le site Rebecca Services", lien: "https://rebeccaservices.com" },
];

/* ---------- Parcours complet (point 8, 4 déc. 2026) ---------- */
// Contrat restaurant signé en ligne qui correspond au prospect (même téléphone, ou même nom de restaurant)
export function contratRestoDuProspect(p, contrats = []) {
  if (!p || p.activite !== "restaurants") return null;
  const tel = chiffresP(p.telephone), nom = motsP(p.nom);
  return (contrats || []).find((c) => (tel.length >= 8 && [c.telephone, c.portable].some((x) => chiffresP(x) === tel))
    || (nom.length >= 3 && motsP(c.nom) === nom)) || null;
}
const RANG = { a_contacter: 0, contacte: 1, proposition: 2, rdv: 3, signe: 4 };
// Étapes du prospect jusqu'à la mise en ligne, et ce qu'il reste à faire
export function etapesProspect(p, { contrat = null, fiche = null } = {}) {
  const resto = p.activite === "restaurants";
  const r = p.statut === "perdu" ? -1 : (RANG[p.statut] ?? 0);
  const contratSigne = resto ? !!contrat || r >= 4 : r >= 4;
  const etapes = [
    { v: "contact", l: "Premier contact", fait: !!p.premierContact || r >= 1,
      action: "Envoie le premier message WhatsApp (bouton « Message WhatsApp prêt »), puis note l'échange." },
    { v: "proposition", l: resto ? "Formules A / B présentées" : "Proposition envoyée", fait: r >= 2,
      action: resto ? "Présente les formules A et B (grille restaurants dans les supports) puis passe à « Proposition envoyée »."
        : "Envoie la proposition (formule, simulateur et PDF dans Pages des pros › Forfait et tarif) puis passe à « Proposition envoyée »." },
    { v: "rdv", l: "Rendez-vous", fait: p.statut === "rdv" || !!(p.rdv && p.rdv.date), optionnel: true, action: "Si besoin, fixe un rendez-vous (il s'affiche dans le Calendrier)." },
    { v: "contrat", l: resto ? "Contrat signé en ligne" : "Accord signé", fait: contratSigne,
      action: resto ? "Envoie le lien du contrat restaurant (« 📄 Contrat ») : le restaurant le remplit et le signe en ligne."
        : "Quand il accepte l'offre, passe le statut à « Signé »." },
    resto
      ? { v: "partenaire", l: "Contrat validé, espace créé", fait: !!contrat && contrat.statut === "valide",
        action: "Rebecca valide le contrat dans Partenaires › Restaurants (création de l'espace du restaurant)." }
      : { v: "partenaire", l: "Dossier partenaire", fait: !!(p.dossierCree || p.proId), action: "Rebecca convertit le prospect en partenaire (bouton « Convertir en partenaire »)." },
  ];
  if (!resto) etapes.push({ v: "en_ligne", l: "Fiche en ligne", fait: !!fiche && fiche.statut === "accepte",
    action: "Rebecca complète le dossier (osek pour une formule payante, photos) dans l'Annuaire des professionnels puis l'accepte." });
  const prochaine = r < 0 ? null : etapes.find((e) => !e.fait && !e.optionnel) || null;
  return { etapes, prochaine, faites: etapes.filter((e) => e.fait).length, total: etapes.length, perdu: r < 0,
    signerAuto: resto && !!contrat && r < 4 && r >= 0 };
}
// Lien du contrat ou des conditions à envoyer selon l'activité
export const lienContratProspect = (p) => (p.activite === "restaurants"
  ? { l: "le contrat partenaire restaurant, à remplir et signer en ligne", lien: "https://rebeccaservices.com/#/restaurant-partenaire" }
  : { l: "les formules et les conditions des professionnels partenaires (inscription en ligne)", lien: "https://rebeccaservices.com/#/pro" });


/* ---------- Envoi rapide à un nouveau contact (4 déc. 2026, demande de Rebecca) ----------
   Elle tape un nom et un numéro (ou un compte Instagram / Facebook), choisit un message de présentation (sans prix :
   on renvoie toujours vers le site), puis l'envoie par WhatsApp, Instagram ou Facebook. Le contact est enregistré
   tout seul dans la Prospection (relances J+3 / J+10), sans doublon. */
// « @compte », « compte » ou adresse complète instagram.com / facebook.com → « compte » ; "" si rien d'utilisable
export function compteReseau(v) {
  const c = String(v || "").trim().replace(/^(https?:\/\/)?(www\.|m\.)?(instagram|facebook)\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._-]{2,60}$/.test(c) ? c : "";
}
export const MESSAGES_PRESENTATION = [
  { v: "site", l: "Présenter le site (particuliers)", lien: "https://rebeccaservices.com",
    texte: "Bonjour {prenom}, c'est Rebecca de Rebecca Services, à Netanya. Je vous présente mon site : transport et livraison, ramassage scolaire, beauté et bien-être, créations Epoxy et applications. Tout est expliqué, et vous pouvez demander un devis en quelques secondes : {lien}\nN'hésitez pas si vous avez une question !" },
  { v: "transport", l: "Transport et livraison", lien: "https://rebeccaservices.com/#/rs/transport",
    texte: "Bonjour {prenom}, c'est Rebecca de Rebecca Services. Je propose le transport de personnes, l'aéroport, les courses et la livraison de colis à Netanya et dans tout Israël. Le prix s'affiche directement sur le site, avec un devis immédiat : {lien}\nÀ votre disposition !" },
  { v: "pros", l: "Professionnel : annuaire gratuit", lien: "https://rebeccaservices.com/#/pro",
    texte: "Bonjour {prenom}, c'est Rebecca de Rebecca Services. J'ai créé un annuaire des professionnels francophones en Israël{entreprise}. L'inscription est gratuite et vous rend visible auprès de nos clients. Il suffit de remplir la fiche ici : {lien}\nJe peux aussi vous présenter nos formules Vitrine, Business et Pack Pro si vous voulez aller plus loin." },
  { v: "restos", l: "Restaurant : partenaire livraison", lien: "https://rebeccaservices.com/#/restaurant-partenaire",
    texte: "Bonjour {prenom}, c'est Rebecca de Rebecca Services, à Netanya. Je propose aux restaurants{entreprise} la livraison directe de leurs commandes par nos soins. Toutes les conditions sont expliquées ici : {lien}\nJe peux passer vous présenter tout ça quand cela vous arrange." },
  { v: "libre", l: "Message libre", lien: "https://rebeccaservices.com", texte: "Bonjour {prenom}, c'est Rebecca de Rebecca Services. " },
];
export function messagePresentation(modele, { prenom = "", entreprise = "", lien = "" } = {}) {
  const m = MESSAGES_PRESENTATION.find((x) => x.v === modele) || MESSAGES_PRESENTATION[0];
  return m.texte
    .replace(/\{prenom\}/g, String(prenom).trim())
    .replace(/\{entreprise\}/g, String(entreprise).trim() ? ` (${String(entreprise).trim()})` : "")
    .replace(/\{lien\}/g, lien || m.lien)
    .replace(/Bonjour ,/g, "Bonjour,");
}
// Lien qui ouvre la conversation privée ; pour Instagram et Facebook, le texte ne peut pas être prérempli :
// l'admin le copie d'abord, Rebecca n'a plus qu'à coller.
export function lienConversation(canal, { telephone = "", instagram = "", facebook = "" } = {}, texte = "") {
  if (canal === "instagram") { const c = compteReseau(instagram); return c ? `https://ig.me/m/${c}` : ""; }
  if (canal === "facebook") { const c = compteReseau(facebook); return c ? `https://m.me/${c}` : ""; }
  let t = String(telephone || "").replace(/\D/g, "");
  if (t.length < 9) return "";
  if (t.startsWith("0")) t = "972" + t.slice(1);
  return `https://wa.me/${t}?text=${encodeURIComponent(texte)}`;
}
const NOMS_CANAUX = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook" };
// Prospect créé (ou complété) après un envoi : échange noté, statut « Contacté », relances programmées
export function prospectApresEnvoi(existant, form, canal, modele, aujourdhui, quandMs = Date.now()) {
  const base = existant || { ...prospectVide(), id: nouvelIdProspect(), creeLeMs: quandMs, source: canal === "whatsapp" && form.source !== "whatsapp" ? form.source || "terrain" : form.source || "whatsapp" };
  const p = normaliserProspect({
    ...base,
    nom: base.nom || form.entreprise || "",
    contact: base.contact || form.prenom || "",
    telephone: base.telephone || form.telephone || "",
    instagram: base.instagram || form.instagram || "",
    facebook: base.facebook || form.facebook || "",
    ville: base.ville || form.ville || "",
    activite: base.activite || (modele === "restos" ? "restaurants" : ""),
    par: base.par || form.par, parNom: base.parNom || form.parNom,
  });
  const m = MESSAGES_PRESENTATION.find((x) => x.v === modele) || MESSAGES_PRESENTATION[0];
  return normaliserProspect(ajouterEchange(p, { date: aujourdhui, type: canal, texte: `Message « ${m.l} » envoyé par ${NOMS_CANAUX[canal] || canal}` }, quandMs));
}
// Prospect déjà connu avec ce numéro ou ce compte (pour compléter sa fiche plutôt que d'en créer une seconde)
export function prospectConnu(prospects, { telephone = "", instagram = "", facebook = "" } = {}) {
  const tel = String(telephone || "").replace(/\D/g, "").replace(/^972/, "0");
  const ig = compteReseau(instagram).toLowerCase(), fb = compteReseau(facebook).toLowerCase();
  return (prospects || []).find((p) => (tel.length >= 9 && String(p.telephone || "").replace(/\D/g, "").replace(/^972/, "0") === tel)
    || (ig && String(p.instagram || "").toLowerCase() === ig) || (fb && String(p.facebook || "").toLowerCase() === fb)) || null;
}
