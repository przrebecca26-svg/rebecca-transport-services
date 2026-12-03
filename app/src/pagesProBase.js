import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, onSnapshot, runTransaction, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { reduirePhoto } from "./photoReduite.js";
import {
  ajouterVersion, appliquerEditionPro, conflitPage, droitsPublicsPage, editionDepuisPage, filtrerAvecDroits, formulePage, lireEdition, publiqueApresEditionPro, versionsApres, jetonAleatoire, lirePagePublique, lireVersions, normaliserPage, pageHorsLigne, pagePublique, photosAEffacer, photosPermises, photosReferencees,
} from "./pricing/pagesPro.js";

// GENERATEUR DE PAGES PROFESSIONNELLES - lecture et ecriture Firebase (lot 1, 27 nov. 2026). Voir pricing/pagesPro.js.
// Regles v42 : pagesProAdmin et pagesProVersions = Rebecca seule ; pagesPubliques, pagesApercus, pagesPhotos =
// lecture d'UN document par son identifiant (jamais de liste), ecriture par Rebecca seule.

// Lot R1 (27 nov. 2026) : les pages des RESTAURANTS (type « restaurant ») sont dans les memes collections protegees
// (Rebecca seule, regles v42, aucune nouvelle regle) mais n'apparaissent QUE dans l'Admin Restaurants ;
// celles des pros n'apparaissent que dans « Pages des pros ». Revenus et tarifs restent separes.
const colAdmin = () => "pagesProAdmin";
const colVersions = () => "pagesProVersions";

/* ---------- Pages (espace prive de Rebecca) ---------- */
export function usePagesAdmin(univers = "pros") {
  const [l, setL] = useState(null);
  useEffect(() => onSnapshot(collection(db, colAdmin()), (s) => {
    const pages = [];
    const type = univers === "restos" ? "restaurant" : "pro";
    s.forEach((d) => { try { const p = normaliserPage(JSON.parse(d.data().json || "{}")); if (p.type === type) pages.push(p); } catch { /* page illisible ignoree */ } });
    setL(pages.sort((a, b) => b.majLeMs - a.majLeMs));
  }, () => setL([])), [univers]);
  return l;
}
// base (facultatif) : date de la version chargée par l'éditeur. Si la page a été modifiée depuis sur un autre appareil,
// rien n'est écrit et l'erreur « CONFLIT » est renvoyée (3 déc. 2026, point 7 : aucune page écrasée par une copie périmée).
export async function enregistrerPageAdmin(page, base = null) {
  const ref = doc(db, colAdmin(page.type), page.id);
  const json = JSON.stringify(normaliserPage(page));
  if (base == null) return setDoc(ref, { json, majLe: serverTimestamp() });
  return runTransaction(db, async (t) => {
    const s = await t.get(ref);
    let serveur = null;
    try { serveur = s.exists() ? JSON.parse(s.data().json || "{}") : null; } catch { serveur = null; }
    if (conflitPage(serveur, base)) throw new Error("CONFLIT");
    t.set(ref, { json, majLe: serverTimestamp() });
  });
}

export function useVersionsPage(id, type = "pro") {
  const [v, setV] = useState([]);
  useEffect(() => (id ? onSnapshot(doc(db, colVersions(type), id), (s) => setV(s.exists() ? lireVersions(s.data().json) : []), () => setV([])) : undefined), [id, type]);
  return v;
}
// Version en ligne (lue par son adresse)
export async function lirePublique(adresse) {
  if (!adresse) return null;
  const s = await getDoc(doc(db, "pagesPubliques", adresse));
  return s.exists() ? lirePagePublique(s.data().json) : null;
}
// 3 déc. 2026 : droits publics d'une page (formule, modules, photos), écrits par Rebecca seule (règles v44)
export async function lireDroitsPage(adresse) {
  if (!adresse) return null;
  const s = await getDoc(doc(db, "pagesDroits", adresse)).catch(() => null);
  return s && s.exists() ? s.data() : null;
}
export async function ecrireDroitsPage(page, dossier) {
  if (!page || page.type !== "pro" || !page.adresse) return false;
  const d = droitsPublicsPage(page, dossier);
  const avant = await lireDroitsPage(page.adresse);
  if (avant && JSON.stringify({ formule: avant.formule, modules: avant.modules, photos: avant.photos, proId: avant.proId }) === JSON.stringify(d)) return false;
  await setDoc(doc(db, "pagesDroits", page.adresse), { ...d, majLe: serverTimestamp() });
  return true;
}

/* ---------- 3 déc. 2026 : le professionnel (Business) gère lui-même sa vitrine (règles v44) ---------- */
export function useEditionPro(proId) {
  const [e, setE] = useState(undefined);
  useEffect(() => (proId ? onSnapshot(doc(db, "pagesProEdition", proId), (s) => setE(s.exists() ? { ...s.data(), edition: lireEdition(s.data().json) } : null), () => setE(null)) : undefined), [proId]);
  return e;
}
// Enregistre ET publie la modification du pro : version précédente gardée (5), refus si modifiée ailleurs entre-temps
export async function publierEditionPro({ proId, adresse, edition, base, auteur }) {
  const ref = doc(db, "pagesProEdition", proId);
  const refPub = doc(db, "pagesPubliques", adresse);
  const maintenant = Date.now();
  return runTransaction(db, async (t) => {
    const s = await t.get(ref);
    const p = await t.get(refPub);
    const avant = s.exists() ? s.data() : null;
    if (avant && base != null && Number(avant.majLeMs) > Number(base) + 1) throw new Error("CONFLIT");
    const pub = p.exists() ? lirePagePublique(p.data().json) : null;
    if (!pub || pub.statut !== "publiee") throw new Error("Ta page n'est pas en ligne : demande à Rebecca de la publier.");
    const ancienJson = avant ? avant.json : JSON.stringify(editionDepuisPage(pub));
    const json = JSON.stringify(lireEdition(JSON.stringify(edition)));
    t.set(ref, { json, versions: versionsApres(avant && avant.versions, ancienJson), majLeMs: maintenant, majLe: serverTimestamp(), auteur: String(auteur || "pro").slice(0, 60) });
    t.set(refPub, { json: JSON.stringify(publiqueApresEditionPro(pub, lireEdition(json), maintenant)), majLe: serverTimestamp() });
    return maintenant;
  });
}
export async function ajouterPhotoPro(fichier, pageId, type = "photo") {
  return ajouterPhoto(fichier, pageId, type);
}

export function usePagePublique(adresse) {
  const [p, setP] = useState(undefined);
  const [droits, setDroits] = useState(undefined);
  useEffect(() => { if (adresse) lireDroitsPage(adresse).then(setDroits, () => setDroits(null)); }, [adresse]);
  useEffect(() => (adresse ? onSnapshot(doc(db, "pagesPubliques", adresse), (s) => setP(s.exists() ? lirePagePublique(s.data().json) : null), () => setP(null)) : undefined), [adresse]);
  // 3 déc. 2026 : la formule fait foi (pagesDroits, Rebecca seule) : jamais une section ou une photo non comprise
  if (p === undefined || droits === undefined) return undefined;
  return p && droits ? filtrerAvecDroits(p, droits) : p;
}
export function useApercu(jeton) {
  const [p, setP] = useState(undefined);
  useEffect(() => (jeton ? onSnapshot(doc(db, "pagesApercus", jeton), (s) => {
    if (!s.exists()) return setP(null);
    const d = s.data();
    return setP(Number(d.expireLeMs) < Date.now() ? null : lirePagePublique(d.json));
  }, () => setP(null)) : undefined), [jeton]);
  return p;
}

// 3 déc. 2026 : la carte de l'annuaire montre le vrai logo du pro. Si sa fiche n'a pas de logo, on reprend celui de sa
// vitrine publiée (seulement si sa formule autorise les photos). Un logo déjà mis dans la fiche n'est jamais remplacé.
export async function copierLogoVersAnnuaire(page, dossier) {
  if (!page || page.type !== "pro" || !page.proId || !page.logo || page.statut !== "publiee") return false;
  if (!photosPermises(formulePage(page, dossier))) return false;
  const ref = doc(db, "reglages", "prosImg_" + page.proId);
  const s = await getDoc(ref);
  if (s.exists() && s.data().logo) return false;
  const ph = await getDoc(doc(db, "pagesPhotos", page.logo));
  const donnees = ph.exists() ? ph.data().donnees || "" : "";
  if (!/^data:image\//.test(donnees)) return false;
  await setDoc(ref, { logo: donnees, photos: s.exists() ? (s.data().photos || []).slice(0, 4) : [], majLe: serverTimestamp() });
  return true;
}
export async function copierLogosVersAnnuaire(pages, dossiers) {
  let n = 0;
  for (const p of pages || []) n += (await copierLogoVersAnnuaire(p, (dossiers || []).find((d) => d.id === p.proId)).catch(() => false)) ? 1 : 0;
  return n;
}

// Publier : version en ligne + version gardee (5 dernieres) ; si l'adresse a change, l'ancienne est retiree
export async function publierPage(page, dossier, versions, ancienneAdresse = "") {
  const maintenant = Date.now();
  const p = normaliserPage({ ...page, statut: "publiee", publieeLeMs: maintenant, majLeMs: maintenant });
  const lot = writeBatch(db);
  lot.set(doc(db, "pagesPubliques", p.adresse), { json: JSON.stringify(pagePublique(p, dossier)), majLe: serverTimestamp() });
  if (ancienneAdresse && ancienneAdresse !== p.adresse) lot.delete(doc(db, "pagesPubliques", ancienneAdresse));
  lot.set(doc(db, colVersions(p.type), p.id), { json: JSON.stringify(ajouterVersion(versions, p, maintenant)), majLe: serverTimestamp() });
  lot.set(doc(db, colAdmin(p.type), p.id), { json: JSON.stringify(p), majLe: serverTimestamp() });
  await lot.commit();
  copierLogoVersAnnuaire(p, dossier).catch(() => {});
  ecrireDroitsPage(p, dossier).catch(() => {}); // 3 déc. 2026 : formule et modules qui font foi sur la page publique
  return p;
}
// Suspendre / archiver / remettre en preparation : la page en ligne n'affiche plus que « momentanement indisponible »
export async function retirerPage(page, statut) {
  const p = normaliserPage({ ...page, statut, majLeMs: Date.now() });
  const lot = writeBatch(db);
  if (p.adresse) lot.set(doc(db, "pagesPubliques", p.adresse), { json: JSON.stringify(pageHorsLigne(p, statut === "archivee" ? "archivee" : "suspendue")), majLe: serverTimestamp() });
  lot.set(doc(db, colAdmin(p.type), p.id), { json: JSON.stringify(p), majLe: serverTimestamp() });
  await lot.commit();
  return p;
}
// Apercu prive pour le client : lien secret, expire au bout de 14 jours (ou quand Rebecca le retire)
export async function creerApercu(page, dossier) {
  const jeton = page.apercu && page.apercu.jeton && page.apercu.expireLeMs > Date.now() ? page.apercu.jeton : jetonAleatoire(28);
  const expireLeMs = Date.now() + 14 * 24 * 3600 * 1000;
  await setDoc(doc(db, "pagesApercus", jeton), { json: JSON.stringify(pagePublique(page, dossier)), expireLeMs, majLe: serverTimestamp() });
  return { jeton, expireLeMs };
}
export const supprimerApercu = (jeton) => (jeton ? deleteDoc(doc(db, "pagesApercus", jeton)) : Promise.resolve());

/* ---------- Photos : une photo par document, lue seulement par son numero ---------- */
const nouvelIdPhoto = () => `ph${Date.now().toString(36)}${jetonAleatoire(10)}`;
// type : logo (petit), photo (galerie, produits, couverture)
export async function ajouterPhoto(fichier, pageId, type = "photo") {
  const donnees = await reduirePhoto(fichier, type === "logo" ? { cote: 700, qualite: 0.85, maxOctets: 200000 } : { cote: 1200, qualite: 0.8, maxOctets: 330000 });
  const id = nouvelIdPhoto();
  await setDoc(doc(db, "pagesPhotos", id), { donnees, pageId, octets: donnees.length, majLe: serverTimestamp() });
  return { id, octets: donnees.length };
}
// Photo deja en texte (restauration d'une sauvegarde) : meme numero qu'avant, pour que la page la retrouve
export const remettrePhoto = (id, donnees, pageId) => setDoc(doc(db, "pagesPhotos", id), { donnees, pageId, octets: donnees.length, majLe: serverTimestamp() });
const cachePhotos = new Map();
export async function lirePhoto(id) {
  if (!id) return "";
  if (cachePhotos.has(id)) return cachePhotos.get(id);
  const promesse = getDoc(doc(db, "pagesPhotos", id)).then((s) => (s.exists() ? s.data().donnees || "" : "")).catch(() => "");
  cachePhotos.set(id, promesse);
  return promesse;
}
export function usePhoto(id) {
  const [d, setD] = useState("");
  useEffect(() => {
    let vivant = true;
    setD("");
    if (id) lirePhoto(id).then((x) => vivant && setD(x));
    return () => { vivant = false; };
  }, [id]);
  return d;
}
// Menage : efface les photos de la page qui ne servent plus (ni brouillon, ni en ligne, ni anciennes versions)
export async function rangerPhotos(page, versions, publiee) {
  const aEffacer = photosAEffacer(page, versions, publiee);
  if (!aEffacer.length) return page;
  await Promise.all(aEffacer.map((id) => deleteDoc(doc(db, "pagesPhotos", id)).catch(() => {})));
  const info = { ...page.photosInfo };
  for (const id of aEffacer) { delete info[id]; cachePhotos.delete(id); }
  return { ...page, photosInfo: info };
}

/* ---------- Sauvegarde sur le telephone (ZIP) : textes + photos, sans rien doubler dans Firebase ---------- */
export async function exporterPages(pages, versionsParPage = {}) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  zip.file("LISEZMOI.txt", "Sauvegarde des pages professionnelles - Rebecca Services.\nPour restaurer : Admin > Pages des pros > Restaurer une sauvegarde, et choisir ce fichier.\n");
  for (const p of pages) {
    const dossier = zip.folder(p.adresse || p.id);
    dossier.file("page.json", JSON.stringify({ page: p, versions: versionsParPage[p.id] || [] }, null, 1));
    const ids = new Set([...photosReferencees(p), ...Object.keys(p.photosInfo || {})]);
    for (const id of ids) {
      const d = await lirePhoto(id);
      if (d) dossier.file(`photos/${id}.jpg`, d.split(",")[1] || "", { base64: true });
    }
  }
  return zip.generateAsync({ type: "blob" });
}
// Restaurer : remet les pages (et leurs photos) telles qu'elles etaient au moment de la sauvegarde
export async function restaurerSauvegarde(fichier) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(fichier);
  const restaurees = [];
  for (const nom of Object.keys(zip.files).filter((n) => /(^|\/)page\.json$/.test(n))) {
    const base = nom.replace(/page\.json$/, "");
    const { page, versions } = JSON.parse(await zip.file(nom).async("string"));
    const p = normaliserPage(page);
    for (const f of Object.keys(zip.files).filter((n) => n.startsWith(base + "photos/") && n.endsWith(".jpg"))) {
      const id = f.slice(base.length + 7, -4);
      const b64 = await zip.file(f).async("base64");
      await remettrePhoto(id, `data:image/jpeg;base64,${b64}`, p.id);
    }
    await enregistrerPageAdmin(p);
    if (Array.isArray(versions) && versions.length) await setDoc(doc(db, colVersions(p.type), p.id), { json: JSON.stringify(versions), majLe: serverTimestamp() });
    restaurees.push(p.nom || p.id);
  }
  return restaurees;
}

/* ---------- Grille Digital et dossier pro ---------- */
export { useGrilleDigitalPro, GRILLE_DEPART } from "./components/DigitalPro.jsx";

/* ---------- Restaurants (lot R1) ---------- */
// Contrats signes (pour l'offre des 10 premiers) : nom et date de signature seulement
export async function lireContratsSignes() {
  const { getDocs, query, where } = await import("firebase/firestore");
  const r = await getDocs(query(collection(db, "contratsRestos"), where("statut", "in", ["signe", "valide"])));
  return r.docs.map((d) => { const x = d.data(); return { id: d.id, nom: x.nom || "", signeLeMs: x.signeLe && x.signeLe.toMillis ? x.signeLe.toMillis() : 0 }; });
}
// Lien de la page sur la fiche du restaurant (#/restaurants) : bouton « Voir sa page »
export async function lienSurFicheResto(restoId, lienPage) {
  if (!restoId) return;
  const s = await getDoc(doc(db, "reglages", "vitrineRestos"));
  let l = [];
  try { l = JSON.parse((s.exists() && s.data().json) || "[]"); } catch { l = []; }
  if (!l.some((x) => x.id === restoId)) return;
  const suite = l.map((x) => (x.id === restoId ? { ...x, page: lienPage || "" } : x));
  await setDoc(doc(db, "reglages", "vitrineRestos"), { json: JSON.stringify(suite.slice(0, 50)), majLe: serverTimestamp() });
}
// Carte en ligne et photos du menu deja gerees dans la fiche du restaurant (aucune copie)
export function useMenuFicheResto(restoId) {
  const [m, setM] = useState({ carteTexte: "", pages: [] });
  useEffect(() => {
    if (!restoId) return undefined;
    const a = onSnapshot(doc(db, "reglages", "vitrineCarte_" + restoId), (s) => setM((x) => ({ ...x, carteTexte: s.exists() ? String(s.data().texte || "") : "" })), () => {});
    const b = onSnapshot(doc(db, "reglages", "vitrineMenu_" + restoId), (s) => setM((x) => ({ ...x, pages: s.exists() ? s.data().pages || [] : [] })), () => {});
    return () => { a(); b(); };
  }, [restoId]);
  return m;
}
