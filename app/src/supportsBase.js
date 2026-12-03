// MES SUPPORTS COMMERCIAUX — accès aux fichiers (3 décembre 2026). Règles : pricing/stockageSupports.js.
// Collection supportsCommerciaux (règles v43 : Rebecca seule). Rien d'autre du site n'est touché.
import { useEffect, useState } from "react";
import { deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { reduirePhoto } from "./photoReduite.js";
import { depuisBase64, enBase64, lireConfig, normaliserSupport } from "./pricing/supportsCommerciaux.js";
import { compteurStockage, decouper, doublon, empreinte, idMorceau, importsANettoyer, placeOccupee } from "./pricing/stockageSupports.js";

const C = "supportsCommerciaux";
export const nouvelIdSupport = () => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export function useIndexSupports(actif = true) {
  const [l, setL] = useState(null);
  useEffect(() => (actif ? onSnapshot(doc(db, C, "index"), (s) => {
    try { setL((JSON.parse((s.exists() && s.data().json) || "[]") || []).map(normaliserSupport)); } catch (x) { setL([]); }
  }, () => setL([])) : undefined), [actif]);
  return l;
}
// 3 déc. 2026 (Rebecca) : vue de l'équipe commerciale (Jérémy) = les mêmes documents, sans copie des fichiers.
// Seulement la liste des documents partageables (ni internes, ni brouillons, ni archivés) et leurs numéros,
// que les règles v44 utilisent pour n'ouvrir QUE ces fichiers-là.
export const indexCommercial = (liste) => (liste || []).filter((d) => !d.integre && d.niveau !== "interne" && d.statut !== "brouillon" && !d.archive).map((d) => ({ ...normaliserSupport(d), donnees: "" }));
export function useIndexCommercial(actif = true) {
  const [l, setL] = useState(null);
  useEffect(() => (actif ? onSnapshot(doc(db, C, "indexCommercial"), (s) => {
    try { setL((JSON.parse((s.exists() && s.data().json) || "[]") || []).map(normaliserSupport)); } catch (x) { setL([]); }
  }, () => setL([])) : undefined), [actif]);
  return l;
}
export async function synchroniserIndexCommercial(liste) {
  const l = indexCommercial(liste);
  const json = JSON.stringify(l);
  const s = await getDoc(doc(db, C, "indexCommercial")).catch(() => null);
  if (s && s.exists() && s.data().json === json) return false;
  await setDoc(doc(db, C, "indexCommercial"), { json, ids: l.map((d) => d.id), majLe: serverTimestamp() });
  return true;
}
export async function enregistrerIndex(liste) {
  await setDoc(doc(db, C, "index"), { json: JSON.stringify(liste.filter((d) => !d.integre).map((d) => ({ ...normaliserSupport(d), donnees: "" }))), majLe: serverTimestamp() });
  await synchroniserIndexCommercial(liste).catch(() => {}); // Jérémy voit tout de suite les changements
}
export function useConfigSupports() {
  const [c, setC] = useState(null);
  useEffect(() => onSnapshot(doc(db, C, "config"), (s) => setC(lireConfig(s.exists() ? s.data().json : "{}")), () => setC(lireConfig("{}"))), []);
  return c;
}
export const enregistrerConfig = (c) => setDoc(doc(db, C, "config"), { json: JSON.stringify(c), majLe: serverTimestamp() });

/* ---------- Compression (sans perte visible) ---------- */
const dataUrlEnOctets = (u) => depuisBase64(u.split(",")[1] || "");
async function compresser(fichier) {
  const brut = new Uint8Array(await fichier.arrayBuffer());
  if (/^image\//.test(fichier.type)) {
    // photo : 2400 px de côté au plus, JPEG de bonne qualité ; on garde l'original s'il est déjà plus léger
    try {
      const u = await reduirePhoto(fichier, { cote: 2400, qualite: 0.86, maxOctets: 2500000 });
      const o = dataUrlEnOctets(u);
      if (o.length < brut.length) return { octets: o, type: "image/jpeg", gain: brut.length - o.length };
    } catch (x) { /* image gardée telle quelle */ }
    return { octets: brut, type: fichier.type, gain: 0 };
  }
  if (fichier.type === "application/pdf") {
    // PDF : réenregistré en objets compressés (sans toucher aux images) ; gardé seulement s'il est plus léger
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(brut, { ignoreEncryption: true });
      const o = await pdf.save({ useObjectStreams: true });
      if (o.length < brut.length * 0.97) return { octets: o, type: "application/pdf", gain: brut.length - o.length };
    } catch (x) { /* PDF gardé tel quel */ }
  }
  return { octets: brut, type: fichier.type, gain: 0 };
}

/* ---------- Miniatures ---------- */
async function pdfjs() {
  const lib = await import("pdfjs-dist");
  const w = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  lib.GlobalWorkerOptions.workerSrc = w.default;
  return lib;
}
export async function pagesPdf(octets, largeur = 1200, onPage = null, format = "image/jpeg") {
  const lib = await pdfjs();
  const pdf = await lib.getDocument({ data: octets.slice() }).promise;
  const images = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const v = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: largeur / v.width });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    images.push(format === "image/png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.88));
    if (onPage) onPage(images.slice());
  }
  return images;
}
async function miniatureDe(octets, type) {
  try {
    let src;
    if (type === "application/pdf") src = (await pagesPdf(octets, 360)).slice(0, 1)[0];
    else src = URL.createObjectURL(new Blob([octets], { type }));
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
    const k = Math.min(1, 320 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.7);
  } catch (x) { return ""; }
}
export function useMiniature(d) {
  const [src, setSrc] = useState(d.url || "");
  useEffect(() => {
    if (d.url || d.integre || d.source === "texte") return undefined;
    let actif = true;
    getDoc(doc(db, C, "m_" + d.id)).then((s) => actif && s.exists() && setSrc(s.data().donnees || "")).catch(() => {});
    return () => { actif = false; };
  }, [d.id, d.url, d.source]);
  return src;
}

/* ---------- Cache sur le téléphone (IndexedDB) : un document déjà ouvert ne se relit pas ---------- */
function base() {
  return new Promise((ok, ko) => { try { const r = indexedDB.open("rs-supports", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); } catch (x) { ko(x); } });
}
async function cacheLire(cle) { try { const b = await base(); return await new Promise((ok) => { const r = b.transaction("f").objectStore("f").get(cle); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); } catch (x) { return null; } }
async function cacheEcrire(cle, v) { try { const b = await base(); b.transaction("f", "readwrite").objectStore("f").put(v, cle); } catch (x) { /* cache facultatif */ } }

/* ---------- Envoyer, lire, supprimer ---------- */
// Renvoie { doc } ou { doublon } ou { erreur }
export async function envoyerFichier(fichier, meta, index, config, onProgres = () => {}) {
  const source = new Uint8Array(await fichier.arrayBuffer());
  const hashSource = await empreinte(source); // doublons : sur le fichier d'origine (la compression n'est pas toujours identique)
  const dejaSource = doublon(index, hashSource);
  if (dejaSource && !meta.forcer) return { doublon: dejaSource };
  const { octets, type, gain } = await compresser(fichier);
  if (octets.length > 25 * 1024 * 1024) return { erreur: "Fichier trop lourd après compression (25 Mo au plus)." };
  const hash = await empreinte(octets);
  const deja = doublon(index, hash);
  if (deja && !meta.forcer) return { doublon: deja };
  const b64 = enBase64(octets);
  const morceaux = decouper(b64);
  const mini = await miniatureDe(octets, type);
  const d = normaliserSupport({ ...meta, type, octets: octets.length, octetsMiniature: mini.length, morceaux: morceaux.length, hash, hashSource, stockage: "firestore", creeLeMs: Date.now() });
  const cpt = compteurStockage(index, placeOccupee(d));
  if (!cpt.possible) return { erreur: `Espace réservé aux supports plein (${cpt.pct} %). Supprime ou archive des documents : le reste du site n'est jamais bloqué.` };
  const enCours = [...(config.enCours || []), { id: d.id, morceaux: morceaux.length, debutMs: Date.now() }];
  await enregistrerConfig({ ...config, enCours });
  for (let n = 0; n < morceaux.length; n++) {
    await setDoc(doc(db, C, idMorceau(d.id, n)), { d: morceaux[n] });
    onProgres(Math.round(((n + 1) / morceaux.length) * 100));
  }
  if (mini) await setDoc(doc(db, C, "m_" + d.id), { donnees: mini });
  await enregistrerIndex([d, ...(index || [])]);
  await enregistrerConfig({ ...config, enCours: (config.enCours || []).filter((x) => x.id !== d.id) });
  await cacheEcrire(`${d.id}:${hash}`, octets);
  return { doc: d, gain };
}
// Lit un document (cache, puis morceaux) et vérifie son intégrité ; renvoie des octets
export async function lireFichier(d) {
  if (d.url) return new Uint8Array(await (await fetch(d.url)).arrayBuffer());
  const cle = `${d.id}:${d.hash || "x"}`;
  const c = await cacheLire(cle);
  if (c) return c;
  let b64 = "";
  if (d.morceaux > 0) {
    const parts = await Promise.all(Array.from({ length: d.morceaux }, (_, n) => getDoc(doc(db, C, idMorceau(d.id, n)))));
    if (parts.some((p) => !p.exists())) throw new Error("Fichier incomplet (morceau manquant).");
    b64 = parts.map((p) => p.data().d).join("");
  } else {
    const s = await getDoc(doc(db, C, "f_" + d.id)); // documents enregistrés avant le découpage
    if (!s.exists()) throw new Error("Fichier introuvable.");
    b64 = s.data().donnees || "";
  }
  const octets = depuisBase64(b64);
  if (d.hash && (await empreinte(octets)) !== d.hash) throw new Error("Fichier abîmé : empreinte différente.");
  await cacheEcrire(cle, octets);
  return octets;
}
// Suppression complète : tous les morceaux, la miniature, l'ancien fichier, puis l'entrée de l'index
export async function supprimerFichier(d, index) {
  if (!d.integre) {
    const ids = [...Array.from({ length: d.morceaux || 0 }, (_, n) => idMorceau(d.id, n)), "m_" + d.id, "f_" + d.id];
    for (const id of ids) await deleteDoc(doc(db, C, id)).catch(() => {});
  }
  await enregistrerIndex((index || []).filter((x) => x.id !== d.id));
}
// Imports interrompus : morceaux orphelins supprimés au bout de 15 minutes
export async function nettoyerImports(config, index) {
  const a = importsANettoyer(config.enCours, index);
  if (!a.length) return 0;
  for (const x of a) for (let n = 0; n < (x.morceaux || 0); n++) await deleteDoc(doc(db, C, idMorceau(x.id, n))).catch(() => {});
  await enregistrerConfig({ ...config, enCours: config.enCours.filter((x) => !a.some((y) => y.id === x.id)) });
  return a.length;
}
// Sauvegarde complète hors du site : un ZIP avec tous les fichiers et l'index (catégories, favoris, archives, versions)
export async function exporterTout(index, onProgres = () => {}) {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const ext = (t) => (t === "application/pdf" ? "pdf" : t === "image/png" ? "png" : t === "text/plain" ? "txt" : "jpg");
  let n = 0;
  for (const d of index) {
    const nom = `${d.rubrique}/${String(d.nom).replace(/[\\/:*?"<>|]+/g, "-")}-v${d.numero}-${d.id}.${ext(d.type)}`;
    if (d.source === "texte") zip.file(nom, d.texte);
    else zip.file(nom, await lireFichier(d).catch(() => new Uint8Array()));
    onProgres(++n, index.length);
  }
  zip.file("index-supports.json", JSON.stringify(index.map((d) => ({ ...d, donnees: "" })), null, 2));
  return zip.generateAsync({ type: "uint8array" });
}
