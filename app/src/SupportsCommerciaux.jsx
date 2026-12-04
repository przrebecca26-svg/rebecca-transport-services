import QrCodesSite from "./components/QrCodesSite.jsx";
// MES SUPPORTS COMMERCIAUX v3 (admin, Rebecca seule) — 3 décembre 2026, 13 h.
import { useReglagesClub } from "./clubBase.js";
import { presentationClub } from "./pricing/club.js";
// Six rubriques : catalogues de présentation, grilles tarifaires (dynamiques), livret, publicités et visuels,
// arguments et outils, documents et archives. Fichiers : supportsBase.js (stockage découpé, privé, sans forfait payant).
// v3 : catalogues générés par le site, grilles complètes (conditions), textes commerciaux personnalisables,
// import classé automatiquement, export des pages en JPG / PNG, actions distinctes (voir, télécharger, imprimer, WhatsApp).
import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";
import { TARIFS } from "./pricing/config.js";
import { CATALOGUE_DEPART, activitesEffectives } from "./pricing/catalogue.js";
import { tarifsStandard } from "./pricing/contratResto.js";
import { useGrilleDigitalPro } from "./components/DigitalPro.jsx";
import { aujourdhuiIsrael } from "./prosBase.js";
import { MESSAGES_COMMERCIAUX } from "./pricing/messagesCommerciaux.js";
import { KIT_DOCUMENTS } from "./pricing/kitDocuments.js";
import {
  ACTIVITES_SUPPORTS, CIBLES, KIT_INTEGRE, NIVEAUX_V2, RUBRIQUES, apercuTexte, classementArchives, classerImport, filtrerSupports, grilleCatalogue,
  grilleCoursierTransport, grillePdf, grillePros, grilleRestaurants, grilleTexte, libelleActivite, nouvelleVersion, parCategorie, personnaliser,
  prestationsAffichees, typeDoc, normaliserSupport,
} from "./pricing/supportsCommerciaux.js";
import { SEUILS_ALERTE, compteurStockage, enMo, estimationCouts } from "./pricing/stockageSupports.js";
import {
  enregistrerConfig, enregistrerIndex, envoyerFichier, exporterTout, lireFichier, nettoyerImports, nouvelIdSupport, pagesPdf, supprimerFichier,
  useConfigSupports, useIndexSupports, useIndexCommercial, synchroniserIndexCommercial, useMiniature,
} from "./supportsBase.js";
import { SECTION_CATALOGUE, catalogueActivite, cataloguePresentation, logoActivite } from "./cataloguesGeneres.js";
import "./supports-commerciaux.css";

const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const frMs = (ms) => (ms ? new Date(ms).toLocaleDateString("fr-FR", { timeZone: "Asia/Jerusalem" }) : "");
const extension = (type) => (type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : type === "text/plain" ? "txt" : type === "application/zip" ? "zip" : "jpg");
const nomFichier = (nom, type) => `${String(nom || "document").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "document"}.${extension(type)}`;
const WHATSAPP_RS = "972547380193";

// Partage du VRAI fichier (WhatsApp, e-mail, Fichiers) par la feuille de partage de l'iPhone
async function partager(fichiers) {
  const f = fichiers.map((x) => new File([x.octets], x.nom, { type: x.type }));
  try {
    if (navigator.canShare && navigator.canShare({ files: f })) { await navigator.share({ files: f }); return "partage"; }
  } catch (e) { if (e && e.name === "AbortError") return "annule"; }
  telecharger(fichiers);
  return "telecharge";
}
// Téléchargement direct (enregistrer sur le téléphone ou l'ordinateur)
function telecharger(fichiers) {
  fichiers.forEach((x, i) => setTimeout(() => {
    const url = URL.createObjectURL(new Blob([x.octets], { type: x.type }));
    const a = document.createElement("a"); a.href = url; a.download = x.nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, i * 400));
}
// Impression : le document s'ouvre dans un nouvel onglet (sur iPhone : bouton Partager › Imprimer)
function imprimer(octets, type) {
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const w = window.open(url, "_blank");
  if (w && type !== "application/pdf") w.addEventListener("load", () => { try { w.print(); } catch (x) { /* iPhone : Partager › Imprimer */ } });
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
const lienWa = (texte) => `https://wa.me/?text=${encodeURIComponent(texte)}`;
// Octets d'un support, quelle que soit son origine (fichier stocké, kit du site, document généré, texte)
async function octetsDe(d) {
  if (d.genere) return d.genere();
  if (d.source === "texte") return new TextEncoder().encode(d.texte);
  return lireFichier(d);
}
const typeDe = (d) => (d.source === "texte" ? "text/plain" : d.type);
const fichierDe = async (d) => ({ octets: await octetsDe(d), nom: nomFichier(d.nom, typeDe(d)), type: typeDe(d) });
const dataUrlEnOctets = (u) => { const b = atob(u.split(",")[1]); const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
async function pagesEnImages(d, format) {
  const o = await octetsDe(d);
  const imgs = await pagesPdf(o, 1800, null, format);
  return imgs.map((u, i) => ({ octets: dataUrlEnOctets(u), nom: nomFichier(`${d.nom}-page-${i + 1}`, format), type: format }));
}

/* ---------- Grilles dynamiques (prix ACTIFS du site, pas les valeurs par défaut du code) ---------- */
const logosPng = new Map();
async function grilleAvecLogo(g, auj) {
  const brut = grillePdf(g, auj);
  try {
    const { PDFDocument } = await import("pdf-lib");
    const u = logoActivite(g.activite);
    if (!logosPng.has(u)) logosPng.set(u, new Uint8Array(await (await fetch(u)).arrayBuffer()));
    const logoPng = logosPng.get(u);
    const pdf = await PDFDocument.load(brut);
    const img = await pdf.embedPng(logoPng);
    const p = pdf.getPage(0);
    const { width, height } = p.getSize();
    p.drawImage(img, { x: width - 50 - 88, y: height - 99, width: 88, height: 88 });
    return await pdf.save({ useObjectStreams: true });
  } catch (x) { return brut; }
}
function useGrilles() {
  const digital = useGrilleDigitalPro();
  const club = useReglagesClub(); // 3 déc. 2026 : présentation du Club Partenaires dans la grille des pros
  const [restos, setRestos] = useState(null);
  const [catalogue, setCatalogue] = useState(null);
  const [activites, setActivites] = useState([]);
  useEffect(() => onSnapshot(doc(db, "reglages", "restos"), (s) => setRestos(s.exists() ? s.data() : {}), () => setRestos({})), []);
  useEffect(() => onSnapshot(collection(db, "catalogue"), (s) => setCatalogue(s.docs.map((x) => ({ id: x.id, ...x.data() }))), () => setCatalogue([])), []);
  useEffect(() => onSnapshot(collection(db, "activites"), (s) => setActivites(s.docs.map((x) => ({ id: x.id, ...x.data() }))), () => setActivites([])), []);
  return useMemo(() => {
    if (!restos || !catalogue) return null;
    const acts = activitesEffectives(activites);
    const cat = (id) => {
      const a = acts.find((x) => x.id === id) || { nom: id, ajustementPourcent: 0 };
      const p = prestationsAffichees(id, catalogue, CATALOGUE_DEPART);
      return p.length ? grilleCatalogue(id, a.nom, p, a.ajustementPourcent || 0, a) : null;
    };
    return [grilleCoursierTransport(TARIFS), grilleRestaurants(tarifsStandard(restos), TARIFS), grillePros(digital, club && club.actif ? presentationClub(club) : null), ...["nails", "hair", "slim", "regenx", "epoxy", "digital"].map(cat)].filter(Boolean);
  }, [restos, catalogue, activites, digital, club]);
}
function GrilleEcran({ g, onFermer, auj, onGarder, setInfo }) {
  const fichier = async () => ({ octets: await grilleAvecLogo(g, auj), nom: nomFichier(`Rebecca-Services-${g.titre}-${auj}`, "application/pdf"), type: "application/pdf" });
  const copier = async () => { try { await navigator.clipboard.writeText(grilleTexte(g, auj)); setInfo("📋 Grille copiée en texte."); } catch (x) { setInfo("Copie impossible."); } };
  return (
    <div className="sc-bloc">
      <button type="button" className="tdb-retour" onClick={onFermer}>← Grilles tarifaires</button>
      <h3 className="sc-titre">{g.titre}</h3>
      <p className="sc-niveau">Commercial (à remettre au client) · prix actifs du site au {fr(auj)}</p>
      <div className="sc-actions">
        <button type="button" className="pp-bouton" onClick={async () => { const r = await partager([await fichier()]); if (r !== "annule") setInfo("📤 Grille prête à envoyer."); }}>💬 WhatsApp</button>
        <button type="button" className="bouton-secondaire" onClick={async () => telecharger([await fichier()])}>⬇ Télécharger</button>
        <button type="button" className="bouton-secondaire" onClick={async () => { const f = await fichier(); imprimer(f.octets, f.type); }}>🖨 Imprimer</button>
        <button type="button" className="bouton-secondaire" onClick={copier}>📋 Copier le texte</button>
        {onGarder && <button type="button" className="bouton-secondaire" onClick={() => onGarder(g)}>💾 Archiver cette version</button>}
      </div>
      {g.sections.filter((s) => s.lignes.length || s.notes.length).map((s) => (
        <div key={s.titre} className="sc-grille-section">
          <h4>{s.titre}</h4>
          {s.lignes.length > 0 && <table className="sc-grille"><tbody>{s.lignes.map((l, i) => <tr key={i}><td>{l.libelle}{l.detail && <small>{l.detail}</small>}</td><td>{l.valeur}</td></tr>)}</tbody></table>}
          {s.notes.map((n, i) => <p key={i} className="tb-note">{n}</p>)}
        </div>
      ))}
      <p className="tb-note">Les publicités ne portent jamais de prix : elles renvoient vers rebeccaservices.com.</p>
    </div>
  );
}

/* ---------- Visionneuse plein écran : glissement entre les pages, zoom, mode présentation ---------- */
function Visionneuse({ docs, depart = 0, onFermer }) {
  const [pages, setPages] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [presentation, setPresentation] = useState(false);
  const [zoom, setZoom] = useState(false);
  const zone = useRef(null);
  useEffect(() => {
    let actif = true;
    const urls = [];
    (async () => {
      const toutes = [];
      for (const d of docs.slice(depart).concat(docs.slice(0, depart))) {
        try {
          if (d.source === "texte") toutes.push({ texte: d.texte, nom: d.nom });
          else {
            const o = await octetsDe(d);
            if (d.type === "application/pdf") { const imgs = await pagesPdf(o, Math.min(1600, window.innerWidth * 2)); imgs.forEach((src, i) => toutes.push({ src, nom: `${d.nom} · page ${i + 1}/${imgs.length}` })); }
            else { const u = URL.createObjectURL(new Blob([o], { type: d.type })); urls.push(u); toutes.push({ src: u, nom: d.nom }); }
          }
          if (actif) setPages(toutes.slice());
        } catch (x) { if (actif) setErreur(x.message || "Ouverture impossible."); }
      }
      if (actif) setChargement(false);
    })();
    const k = (e) => { if (e.key === "Escape") onFermer(); if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && zone.current) zone.current.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * zone.current.clientWidth, behavior: "smooth" }); };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { actif = false; window.removeEventListener("keydown", k); document.body.style.overflow = ""; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={"sc-vision" + (presentation ? " presentation" : "")} role="dialog" aria-modal="true" aria-label="Visionneuse">
      {!presentation && (
        <div className="sc-vision-barre">
          <button type="button" onClick={onFermer}>✕ Fermer</button>
          <button type="button" onClick={() => setZoom(!zoom)}>{zoom ? "Taille normale" : "🔍 Zoom"}</button>
          <button type="button" onClick={() => setPresentation(true)}>▶ Présenter</button>
        </div>
      )}
      {presentation && <button type="button" className="sc-vision-sortir" onClick={() => setPresentation(false)} aria-label="Quitter la présentation">✕</button>}
      <div className={"sc-vision-pages" + (zoom ? " zoom" : "")} ref={zone}>
        {pages.map((p, i) => (
          <figure key={i} className="sc-vision-page" onDoubleClick={() => setZoom(!zoom)}>
            <div className="sc-vision-cadre">{p.src ? <img src={p.src} alt={p.nom} /> : <div className="sc-vision-texte" dir="auto">{p.texte}</div>}</div>
            {!presentation && <figcaption>{p.nom}{pages.length > 1 ? ` · ${i + 1}/${pages.length}` : ""}</figcaption>}
          </figure>
        ))}
        {chargement && !pages.length && <div className="sc-vision-page"><p className="sc-vision-attente">Ouverture…</p></div>}
      </div>
      {chargement && pages.length > 0 && <p className="sc-vision-charge">Chargement des pages suivantes…</p>}
      {erreur && <p className="sc-vision-erreur" role="alert">{erreur}</p>}
    </div>
  );
}

/* ---------- Carte d'un support (miniature entière + 4 actions distinctes) ---------- */
function Carte({ d, choisi, modeChoix, onChoisir, onOuvrir, onMenu, onAction }) {
  const mini = useMiniature(d);
  const src = d.apercu || mini;
  const t = typeDoc(d);
  return (
    <article className={"sc-carte" + (choisi ? " choisi" : "")}>
      <button type="button" className={"sc-mini" + (d.apercu ? " logo" : "")} onClick={() => (modeChoix ? onChoisir(d) : onOuvrir(d))} aria-label={`Voir ${d.nom}`}>
        {src ? <img src={src} alt="" loading="lazy" /> : <span className="sc-mini-vide">{t === "pdf" ? "PDF" : "IMG"}</span>}
        {d.favori && <span className="sc-etoile" aria-label="Favori">★</span>}
        {modeChoix && <span className="sc-coche">{choisi ? "✓" : ""}</span>}
      </button>
      <div className="sc-carte-texte">
        <b>{d.nom}</b>
        <small>{d.genere ? "Généré par le site · toujours à jour" : `${libelleActivite(d.activite)}${d.version ? ` · ${fr(d.version)}` : ""}${d.numero > 1 ? ` · v${d.numero}` : ""}`}</small>
        {(d.statut === "brouillon" || d.niveau === "interne") && <small className="sc-etiquettes">{d.statut === "brouillon" && <span className="sc-etiq brouillon">Brouillon</span>}{d.niveau === "interne" && <span className="sc-etiq interne">🔒 Interne</span>}</small>}
      </div>
      {!modeChoix && (
        <div className="sc-carte-actions">
          <button type="button" onClick={() => onOuvrir(d)} aria-label="Voir en plein écran">👁</button>
          <button type="button" onClick={() => onAction(d, "telecharger")} aria-label="Télécharger">⬇</button>
          <button type="button" onClick={() => onAction(d, "imprimer")} aria-label="Imprimer">🖨</button>
          <button type="button" onClick={() => onAction(d, "partager")} aria-label="Envoyer par WhatsApp" disabled={d.niveau === "interne"}>💬</button>
          <button type="button" onClick={() => onMenu(d)} aria-label={`Plus d'actions pour ${d.nom}`}>•••</button>
        </div>
      )}
    </article>
  );
}
/* ---------- Carte d'un texte commercial : aperçu propre, actions directes ---------- */
function CarteTexte({ d, perso, onMenu, onAction }) {
  const texte = personnaliser(d.texte, perso);
  return (
    <article className="sc-texte">
      <button type="button" className="sc-texte-corps" onClick={() => onMenu(d)} aria-label={`Lire ${d.nom}`}>
        <b>{d.favori ? "★ " : ""}{d.nom}</b>
        <span>{apercuTexte(texte, 110)}</span>
        <small>{(CIBLES.find((c) => c.v === d.cible) || CIBLES[0]).l}{d.statut === "brouillon" ? " · brouillon" : ""}</small>
      </button>
      <div className="sc-texte-actions">
        <button type="button" onClick={() => onAction(d, "copier")}>📋 Copier</button>
        <a href={lienWa(texte)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
        <button type="button" onClick={() => onMenu(d)}>Lire / modifier</button>
      </div>
    </article>
  );
}

/* ---------- Fiche d'actions d'un support ---------- */
function Actions({ d, index, config, onFermer, onOuvrir, onAction, setInfo, auj, perso, lecture = false }) {
  const [f, setF] = useState({ ...d, aussiDans: d.aussiDans || [] });
  const [envoi, setEnvoi] = useState("");
  const remplacer = useRef(null);
  const enIndex = index.some((x) => x.id === d.id);
  // un élément intégré (kit, texte prêt, catalogue généré) reclassé devient une entrée de l'index qui le masque
  const maj = async (patch, msg) => {
    if (d.genere) { setInfo("Les catalogues générés se mettent à jour tout seuls : rien à enregistrer."); return; }
    const { genere, apercu, ...propre } = d; // eslint-disable-line no-unused-vars
    const ligne = { ...propre, ...patch, integre: false, stockage: d.url ? "site" : d.stockage };
    await enregistrerIndex(enIndex ? index.map((x) => (x.id === d.id ? { ...x, ...patch } : x)) : [ligne, ...index]);
    setInfo(msg);
    onFermer();
  };
  const cats = [...new Set([...(config.categories[f.rubrique] || []), f.categorie].filter(Boolean))];
  const estTexte = d.source === "texte";
  const texte = estTexte ? personnaliser(f.texte, perso) : "";
  const pdf = d.type === "application/pdf" && !estTexte;
  return (
    <div className="sc-fiche" role="dialog" aria-modal="true" aria-label={d.nom}>
      <div className="sc-fiche-int">
        <button type="button" className="tdb-retour" onClick={onFermer}>← Retour</button>
        <h3 className="sc-titre">{d.nom}</h3>
        {estTexte ? (
          <>
            <div className="sc-texte-entier" dir="auto">{texte}</div>
            <div className="sc-actions">
              <button type="button" className="pp-bouton" onClick={async () => { try { await navigator.clipboard.writeText(texte); setInfo("📋 Texte copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier</button>
              <a className="bouton-secondaire" href={lienWa(texte)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
              <button type="button" className="bouton-secondaire" onClick={() => maj({ favori: !d.favori }, d.favori ? "Retiré des favoris." : "★ Ajouté aux favoris.")}>{d.favori ? "☆ Retirer des favoris" : "★ Favori"}</button>
            </div>
          </>
        ) : (
          <div className="sc-actions">
            <button type="button" className="pp-bouton" onClick={() => { onFermer(); onOuvrir(d); }}>👁 Voir en plein écran</button>
            <button type="button" className="bouton-secondaire" onClick={() => onAction(d, "telecharger")}>⬇ Télécharger</button>
            <button type="button" className="bouton-secondaire" onClick={() => onAction(d, "imprimer")}>🖨 Imprimer</button>
            {d.niveau !== "interne" && <button type="button" className="bouton-secondaire" onClick={() => onAction(d, "partager")}>💬 Envoyer (WhatsApp…)</button>}
            {pdf && <button type="button" className="bouton-secondaire" onClick={() => onAction(d, "jpg")}>🖼 Pages en JPG</button>}
            {pdf && <button type="button" className="bouton-secondaire" onClick={() => onAction(d, "png")}>🖼 Pages en PNG</button>}
            {!d.genere && !lecture && <button type="button" className="bouton-secondaire" onClick={() => maj({ favori: !d.favori }, d.favori ? "Retiré des favoris." : "★ Ajouté aux favoris.")}>{d.favori ? "☆ Retirer des favoris" : "★ Favori"}</button>}
          </div>
        )}
        {d.niveau === "interne" && <p className="sc-alerte">🔒 Document interne : réservé à toi, à ne jamais envoyer à un client.</p>}
        {d.note && <p className="tb-note">📝 {d.note}</p>}
        {lecture ? null : d.genere ? <p className="tb-note">Catalogue généré par le site à partir des prix actifs et des conditions validées : il est toujours à jour. Pour le garder tel quel à une date, utilise « Archiver cette version » dans Grilles.</p> : (
          <>
            <h4>Classement</h4>
            <label className="champ"><span>Titre</span><input value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
            <label className="champ"><span>Rubrique (déplacer)</span><select value={f.rubrique} onChange={(e) => setF({ ...f, rubrique: e.target.value, categorie: "" })}>{RUBRIQUES.filter((r) => r.v !== "archives").map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}</select></label>
            <label className="champ"><span>Catégorie</span><select value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ"><span>Activité</span><select value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })}>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
            {(estTexte || f.rubrique === "arguments") && <label className="champ"><span>Pour qui</span><select value={f.cible || ""} onChange={(e) => setF({ ...f, cible: e.target.value })}>{CIBLES.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select></label>}
            <label className="champ"><span>Niveau</span><select value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}>{NIVEAUX_V2.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select></label>
            <label className="champ"><span>Statut</span><select value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}><option value="finalise">Actif (finalisé)</option><option value="brouillon">Brouillon</option></select></label>
            <fieldset className="sc-aussi"><legend>Afficher aussi dans (sans copie du fichier)</legend>
              {RUBRIQUES.filter((r) => !["archives", "grilles", f.rubrique].includes(r.v)).map((r) => <label key={r.v}><input type="checkbox" checked={f.aussiDans.includes(r.v)} onChange={() => setF({ ...f, aussiDans: f.aussiDans.includes(r.v) ? f.aussiDans.filter((x) => x !== r.v) : [...f.aussiDans, r.v] })} /> {r.court}</label>)}
            </fieldset>
            <label className="champ"><span>Ordre d'affichage (1 = en premier)</span><input type="number" inputMode="numeric" value={f.ordre === 999 ? "" : f.ordre} onChange={(e) => setF({ ...f, ordre: e.target.value === "" ? 999 : Number(e.target.value) })} /></label>
            {estTexte && <label className="champ"><span>Texte ({"{prenom}"}, {"{entreprise}"}, {"{activite}"} se remplacent tout seuls)</span><textarea rows={8} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} /></label>}
            <label className="champ"><span>Note</span><input value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
            <div className="sc-actions">
              <button type="button" className="pp-bouton" onClick={() => maj({ nom: f.nom, rubrique: f.rubrique, categorie: f.categorie, activite: f.activite, cible: f.cible || "", niveau: f.niveau, statut: f.statut, ordre: f.ordre, texte: f.texte, note: f.note || "", aussiDans: f.aussiDans.filter((x) => x !== f.rubrique) }, "✓ Enregistré.")}>Enregistrer</button>
              {!d.integre && !estTexte && <button type="button" className="bouton-secondaire" disabled={!!envoi} onClick={() => remplacer.current && remplacer.current.click()}>{envoi || "🔄 Remplacer (nouvelle version)"}</button>}
              <button type="button" className="bouton-secondaire" onClick={() => maj({ archive: !d.archive }, d.archive ? "Sorti des archives." : "🗄 Archivé (dans Documents et archives).")}>{d.archive ? "Sortir des archives" : "🗄 Archiver"}</button>
              {!d.integre && enIndex && <button type="button" className="bouton-secondaire sc-danger" onClick={async () => { if (!window.confirm(`Supprimer définitivement « ${d.nom} » (fichier et tous ses morceaux) ?`)) return; await supprimerFichier(d, index); setInfo("🗑 Supprimé."); onFermer(); }}>🗑 Supprimer</button>}
            </div>
            <input ref={remplacer} type="file" hidden accept="application/pdf,image/*" onChange={async (e) => {
              const x = e.target.files && e.target.files[0]; if (!x) return;
              setEnvoi("Envoi…");
              const id = nouvelIdSupport();
              const r = await envoyerFichier(x, { ...nouvelleVersion(d, { id, version: auj }), forcer: true }, index.map((y) => (y.id === d.id ? { ...y, archive: true, remplacePar: id } : y)), config, (p) => setEnvoi(`Envoi ${p} %`));
              setEnvoi("");
              setInfo(r.erreur || `✓ Version ${(d.numero || 1) + 1} enregistrée ; l'ancienne est dans « Anciennes versions ».`);
              if (r.doc) onFermer();
            }} />
            <p className="tb-note">
              {d.version ? `Date du document : ${fr(d.version)}. ` : ""}{d.creeLeMs ? `Ajouté le ${frMs(d.creeLeMs)}. ` : ""}
              {d.url ? "Visuel officiel du kit (sans prix), fichier d'origine conservé tel quel." : estTexte ? (d.integre ? "Texte prêt du site : tes modifications sont enregistrées dans une copie, l'original reste." : "Texte privé, lisible par toi seule.") : `Stocké de façon privée (${enMo(d.octets)}, ${d.morceaux || 1} morceau${d.morceaux > 1 ? "x" : ""}), lisible par toi seule.`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Ajout (plusieurs fichiers à la fois, classés automatiquement, ou un texte) ---------- */
function Ajout({ rubrique, index, config, setInfo, auj }) {
  const [meta, setMeta] = useState({ categorie: "", activite: "general", niveau: rubrique === "publicites" ? "public" : "commercial", statut: "finalise", cible: "" });
  const [auto, setAuto] = useState(true);
  const [fichiers, setFichiers] = useState([]);
  const [texte, setTexte] = useState({ nom: "", texte: "" });
  const [envoi, setEnvoi] = useState("");
  const champ = useRef(null);
  const cats = config.categories[rubrique] || [];
  const envoyer = async () => {
    let l = index;
    const bilan = { ajoutes: 0, doublons: [], erreurs: [] };
    for (let i = 0; i < fichiers.length; i++) {
      const x = fichiers[i];
      const etiquette = `${i + 1}/${fichiers.length} · ${x.name}`;
      setEnvoi(etiquette);
      const c = auto ? classerImport(x.name) : {};
      const dateFichier = x.lastModified ? new Date(x.lastModified).toISOString().slice(0, 10) : auj;
      const r = await envoyerFichier(x, { ...meta, rubrique, nom: x.name.replace(/\.[a-z0-9]+$/i, ""), ...c, id: nouvelIdSupport(), version: dateFichier }, l, config, (p) => setEnvoi(`${etiquette} · ${p} %`));
      if (r.doublon) bilan.doublons.push(x.name);
      else if (r.erreur) { bilan.erreurs.push(`${x.name} : ${r.erreur}`); if (/plein/.test(r.erreur)) break; }
      else { l = [r.doc, ...l]; bilan.ajoutes++; }
    }
    setEnvoi(""); setFichiers([]);
    if (champ.current) champ.current.value = "";
    setInfo([bilan.ajoutes ? `✓ ${bilan.ajoutes} fichier${bilan.ajoutes > 1 ? "s" : ""} ajouté${bilan.ajoutes > 1 ? "s" : ""}${auto ? " et classé" + (bilan.ajoutes > 1 ? "s" : "") : ""}.` : "", bilan.doublons.length ? `Déjà présent${bilan.doublons.length > 1 ? "s" : ""}, non ajouté${bilan.doublons.length > 1 ? "s" : ""} : ${bilan.doublons.join(", ")}.` : "", ...bilan.erreurs].filter(Boolean).join(" "));
  };
  const ajouterTexte = async () => {
    if (!texte.nom.trim() || !texte.texte.trim()) { setInfo("Titre et texte obligatoires."); return; }
    await enregistrerIndex([normaliserSupport({ ...meta, id: nouvelIdSupport(), nom: texte.nom.trim(), texte: texte.texte, rubrique, source: "texte", type: "text/plain", version: auj, creeLeMs: Date.now() }), ...index]);
    setTexte({ nom: "", texte: "" }); setInfo("✓ Texte ajouté.");
  };
  return (
    <details className="sc-bloc sc-ajout" id="sc-ajout">
      <summary>➕ Ajouter dans cette rubrique (importer un fichier ou écrire un texte)</summary>
      <label className="sc-case"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Classer automatiquement selon le nom du fichier (rubrique, catégorie, interne, brouillon)</label>
      {!auto && (
        <>
          <label className="champ"><span>Catégorie</span><select value={meta.categorie} onChange={(e) => setMeta({ ...meta, categorie: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ"><span>Activité</span><select value={meta.activite} onChange={(e) => setMeta({ ...meta, activite: e.target.value })}>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
          <label className="champ"><span>Niveau</span><select value={meta.niveau} onChange={(e) => setMeta({ ...meta, niveau: e.target.value })}>{NIVEAUX_V2.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select></label>
          <label className="champ"><span>Statut</span><select value={meta.statut} onChange={(e) => setMeta({ ...meta, statut: e.target.value })}><option value="finalise">Actif (finalisé)</option><option value="brouillon">Brouillon</option></select></label>
        </>
      )}
      {rubrique === "arguments" && (
        <>
          <label className="champ"><span>Titre du texte</span><input value={texte.nom} onChange={(e) => setTexte({ ...texte, nom: e.target.value })} /></label>
          <label className="champ"><span>Texte ({"{prenom}"}, {"{entreprise}"}, {"{activite}"} possibles)</span><textarea rows={5} value={texte.texte} onChange={(e) => setTexte({ ...texte, texte: e.target.value })} /></label>
          <label className="champ"><span>Type de message</span><select value={meta.categorie} onChange={(e) => setMeta({ ...meta, categorie: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ"><span>Pour qui</span><select value={meta.cible} onChange={(e) => setMeta({ ...meta, cible: e.target.value })}>{CIBLES.map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select></label>
          <button type="button" className="pp-bouton" onClick={ajouterTexte}>Ajouter le texte</button>
          <p className="tb-note">Ou des fichiers :</p>
        </>
      )}
      <label className="champ"><span>Fichiers (PDF, JPG, PNG — plusieurs à la fois)</span><input ref={champ} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFichiers([...(e.target.files || [])])} /></label>
      {/* 4 déc. 2026, 18 h 27 : le bouton est toujours visible (avant, il n'apparaissait qu'après le choix des fichiers) */}
      <button type="button" className="pp-bouton" disabled={!!envoi || !fichiers.length} onClick={envoyer}>{envoi ? `Envoi ${envoi}` : fichiers.length ? `📥 Importer ${fichiers.length} fichier${fichiers.length > 1 ? "s" : ""}` : "📥 Importer (choisis d'abord tes fichiers ci-dessus)"}</button>
      <p className="tb-note">Images compressées sans perte visible ; un fichier déjà présent n'est jamais stocké deux fois ; 25 Mo au plus par fichier. Les anciennes grilles fixes vont directement dans « Anciennes versions ».</p>
    </details>
  );
}

/* ---------- Catégories et sous-catégories créées par Rebecca (« Catégorie › Sous-catégorie ») ---------- */
function Categories({ rubrique, config, setInfo }) {
  const [nouvelle, setNouvelle] = useState("");
  const l = config.categories[rubrique] || [];
  const ecrire = (cats) => enregistrerConfig({ ...config, categories: { ...config.categories, [rubrique]: cats } }).then(() => setInfo("✓ Catégories enregistrées."), () => setInfo("Enregistrement impossible."));
  return (
    <details className="sc-bloc"><summary>🗂 Catégories de cette rubrique</summary>
      {l.map((c, i) => (
        <div key={c} className="sc-cat">
          <span>{c}</span>
          <button type="button" className="bouton-secondaire" disabled={i === 0} onClick={() => { const x = [...l]; [x[i - 1], x[i]] = [x[i], x[i - 1]]; ecrire(x); }} aria-label={`Monter ${c}`}>↑</button>
          <button type="button" className="bouton-secondaire" onClick={() => { const n = window.prompt("Nouveau nom", c); if (n && n.trim() && !l.includes(n.trim())) ecrire(l.map((y) => (y === c ? n.trim() : y))); }}>Renommer</button>
          <button type="button" className="bouton-secondaire" onClick={() => { if (window.confirm(`Retirer la catégorie « ${c} » ? Les documents restent (rangés dans « Autres »).`)) ecrire(l.filter((y) => y !== c)); }} aria-label={`Retirer ${c}`}>✕</button>
        </div>
      ))}
      <label className="champ"><span>Nouvelle catégorie (sous-catégorie : « Catégorie › Sous-catégorie »)</span><input value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} /></label>
      <button type="button" className="bouton-secondaire" onClick={() => { if (nouvelle.trim() && !l.includes(nouvelle.trim())) { ecrire([...l, nouvelle.trim()]); setNouvelle(""); } }}>Ajouter la catégorie</button>
    </details>
  );
}

/* ---------- Stockage : compteur, alertes, coûts, sauvegarde ---------- */
function Stockage({ index, config, setInfo }) {
  const c = compteurStockage(index);
  const e = estimationCouts(index);
  const [prog, setProg] = useState("");
  const nb = index.filter((d) => d.stockage === "firestore" && d.source !== "texte").length;
  return (
    <div className={"sc-bloc sc-stockage" + (c.alerte ? ` alerte-${c.alerte}` : "")}>
      <h4>Mon espace de stockage</h4>
      <div className="sc-jauge" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.pct} aria-label="Stockage utilisé"><span style={{ width: `${Math.min(100, c.pct)}%` }} /></div>
      <p className="tb-note"><b>{enMo(c.utilise)}</b> sur {enMo(c.plafond)} réservés à tes supports ({c.pct} %, {nb} fichier{nb > 1 ? "s" : ""}). Le reste de la base gratuite (au moins 400 Mo) reste toujours libre pour les réservations, commandes et inscriptions.</p>
      {c.alerte > 0 && <p className="sc-alerte" role="alert">⚠️ Seuil de {c.alerte} % atteint{c.alerte >= 80 ? " : archive ou supprime des documents lourds, ou décide du passage au stockage payant." : "."}</p>}
      <details><summary className="tb-note">Coûts et sécurité</summary>
        <p className="tb-note">Stockage : {e.stockage}. Lectures : {e.lectures}. {e.note} Alertes à {SEUILS_ALERTE.join(", ")} %. Documents privés : toi seule (règles Firebase), jamais de lien public. Aucun passage au forfait payant sans ton accord.</p>
      </details>
      <div className="sc-actions">
        <button type="button" className="bouton-secondaire" disabled={!!prog} onClick={async () => { try { const z = await exporterTout(index, (n, t) => setProg(`${n}/${t}`)); setProg(""); await partager([{ octets: z, nom: `Rebecca-Services-supports-${aujourdhuiIsrael()}.zip`, type: "application/zip" }]); } catch (x) { setProg(""); setInfo(x.message); } }}>{prog ? `Sauvegarde ${prog}…` : "💾 Tout sauvegarder (ZIP)"}</button>
        <button type="button" className="bouton-secondaire" onClick={async () => { const n = await nettoyerImports(config, index); setInfo(n ? `🧹 ${n} import(s) interrompu(s) nettoyé(s).` : "🧹 Rien à nettoyer."); }}>🧹 Nettoyer les imports interrompus</button>
      </div>
    </div>
  );
}

/* ---------- Assemblage d'un livret : couverture, sommaire, chapitres, pagination ---------- */
async function assemblerLivret(titre, liste, auj, onProgres = () => {}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Rebecca Services - ${titre}`);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const W = 595.28, H = 841.89;
  const propre = (t) => String(t).replace(/[’‘]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, "-").replace(/₪/g, "ILS").replace(/[^\x20-\xFF]/g, "");
  const couv = pdf.addPage([W, H]);
  couv.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.031, 0.027, 0.035) });
  couv.drawRectangle({ x: 40, y: 40, width: W - 80, height: H - 80, borderColor: rgb(0.79, 0.62, 0.42), borderWidth: 0.8 });
  try { const logo = await pdf.embedPng(new Uint8Array(await (await fetch("/brand/logo-medaillon%20.png")).arrayBuffer())); couv.drawImage(logo, { x: W / 2 - 120, y: H - 400, width: 240, height: 240 }); } catch (x) { /* logo facultatif */ }
  const centre = (p, t, y, size, font, color) => { const z = propre(t); p.drawText(z, { x: Math.max(50, (W - font.widthOfTextAtSize(z, size)) / 2), y, size, font, color }); };
  centre(couv, "Rebecca Services", 330, 34, gras, rgb(0.98, 0.96, 0.95));
  centre(couv, titre, 296, 16, normal, rgb(0.91, 0.66, 0.71));
  centre(couv, `Version du ${fr(auj)}`, 272, 11, normal, rgb(0.79, 0.62, 0.42));
  centre(couv, "rebeccaservices.com  ·  WhatsApp 054 738 0193", 80, 11, normal, rgb(0.79, 0.62, 0.42));
  const pagesSommaire = Math.ceil(liste.length / 26);
  const sommaires = Array.from({ length: pagesSommaire }, () => pdf.addPage([W, H]));
  const debuts = [];
  for (let i = 0; i < liste.length; i++) {
    const x = liste[i];
    onProgres(`${i + 1}/${liste.length}`);
    debuts.push(pdf.getPageCount() + 1);
    const o = await octetsDe(x.d);
    if (x.d.type === "application/pdf") { const src = await PDFDocument.load(o, { ignoreEncryption: true }); (await pdf.copyPages(src, src.getPageIndices())).forEach((p) => pdf.addPage(p)); }
    else {
      const img = x.d.type === "image/png" ? await pdf.embedPng(o) : await pdf.embedJpg(o);
      const k = Math.min((W - 40) / img.width, (H - 40) / img.height);
      const p = pdf.addPage([W, H]);
      p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.031, 0.027, 0.035) });
      p.drawImage(img, { x: (W - img.width * k) / 2, y: (H - img.height * k) / 2, width: img.width * k, height: img.height * k });
    }
  }
  liste.forEach((x, i) => {
    const som = sommaires[Math.floor(i / 26)];
    const rang = i % 26;
    if (rang === 0) {
      som.drawText("Sommaire", { x: 60, y: H - 100, size: 26, font: gras, color: rgb(0.08, 0.07, 0.08) });
      som.drawLine({ start: { x: 60, y: H - 114 }, end: { x: W - 60, y: H - 114 }, thickness: 0.8, color: rgb(0.79, 0.62, 0.42) });
    }
    const y = H - 150 - rang * 24;
    som.drawText(propre(`${i + 1}. ${x.nom}`).slice(0, 70), { x: 60, y, size: 12, font: normal, color: rgb(0.1, 0.1, 0.1) });
    const n = `p. ${debuts[i]}`;
    som.drawText(n, { x: W - 60 - normal.widthOfTextAtSize(n, 12), y, size: 12, font: normal, color: rgb(0.5, 0.42, 0.36) });
  });
  const total = pdf.getPageCount();
  pdf.getPages().forEach((p, i) => { if (i > 0) p.drawText(`${i + 1} / ${total}`, { x: W - 70, y: 18, size: 8, font: normal, color: rgb(0.55, 0.5, 0.5) }); });
  return pdf.save({ useObjectStreams: true });
}
// Livrets préparés (3 déc. 2026, demande de Rebecca) : chapitres pris dans le kit intégré et les catalogues générés
const LIVRETS = [
  ["general", "Livret général Rebecca Services", ["gen_presentation", "kitdoc_catalogue_general", "kitdoc_presentation_du_site"]],
  ["transport", "Livret Transport & Livraison", ["kitdoc_transport_prive", "kitdoc_transferts_aeroport", "kitdoc_coursier_et_livraison", "kitdoc_courses_et_achats", "kitdoc_petits_demenagements", "kitdoc_hatan_et_kala", "kitdoc_mise_a_disposition", "kitdoc_ramassage_scolaire", "gen_coursier-transport"]],
  ["beaute", "Livret Beauté & Bien-être", ["kitdoc_beaute_4_activites", "kitdoc_nails_prestige", "gen_nails", "kitdoc_prestige_hair", "gen_hair", "kitdoc_regenx", "gen_regenx", "kitdoc_prestige_slim_lift", "gen_slim"]],
  ["epoxy", "Livret Boutique Epoxy", ["kitdoc_epoxy_presentation", "kitdoc_epoxy_catalogue_produits", "gen_epoxy"]],
  ["digital", "Livret Digital & Applications", ["kitdoc_digital_applications", "gen_digital"]],
  ["restos", "Livret Restaurants & Traiteurs", ["kitdoc_presentation_restaurants_traiteurs", "kitdoc_restaurants", "kitdoc_traiteurs", "kitdoc_boulangeries_patisseries", "gen_restos"]],
  ["boutiques", "Livret Boutiques & Commerces", ["kitdoc_presentation_boutiques_commerces", "kitdoc_boutiques_vetements_accessoires", "kitdoc_commerces_alimentaires", "gen_pros"]],
  ["pros", "Livret Professionnels partenaires", ["kitdoc_presentation_reseau_professionnels", "kitdoc_pros_independants", "kitdoc_artisans", "kitdoc_pros_beaute", "kitdoc_comparatif_formules_pros", "gen_pros"]],
];
export const LIVRETS_PREPARES = LIVRETS.concat([["complet", "Livret complet de toutes les activités", [...new Set(LIVRETS.flatMap((l) => l[2]))]]]);

/* ---------- Livret personnalisé : choix des chapitres ---------- */
function Livret({ items, setInfo, auj }) {
  const [choix, setChoix] = useState([]);
  const [prog, setProg] = useState("");
  const bascule = (k) => setChoix(choix.includes(k) ? choix.filter((x) => x !== k) : [...choix, k]);
  // Livret complet automatique : présentation générale puis les catalogues générés, dans l'ordre des activités
  const automatique = () => setChoix(items.filter((x) => x.d.genere).map((x) => x.cle));
  const fabriquer = async () => {
    const liste = choix.map((k) => items.find((x) => x.cle === k)).filter(Boolean);
    if (!liste.length) { setInfo("Choisis au moins un chapitre."); return; }
    try {
      const octets = await assemblerLivret("Livret commercial", liste.map((x) => ({ nom: x.nom, d: x.d })), auj, (p) => setProg(p));
      setProg("");
      const r = await partager([{ octets, nom: `Livret-Rebecca-Services-${auj}.pdf`, type: "application/pdf" }]);
      setInfo(r === "annule" ? "" : "📘 Livret prêt.");
    } catch (x) { setProg(""); setInfo(`Livret impossible : ${x.message}`); }
  };
  const groupes = [{ v: "catalogues", court: "Catalogues" }, { v: "grilles", court: "Grilles tarifaires" }, { v: "publicites", court: "Publicités et visuels" }];
  return (
    <div className="sc-bloc">
      <p className="tb-note">« Livret complet » prend la présentation générale et tous les catalogues générés par le site (prix actifs et conditions validées). Tu peux ensuite ajouter ou retirer des chapitres ; l'ordre de tes coches est l'ordre du livret. Jamais de document interne.</p>
      <div className="sc-actions"><button type="button" className="pp-bouton" onClick={automatique}>📘 Livret complet</button><button type="button" className="bouton-secondaire" onClick={() => setChoix([])}>Tout retirer</button></div>
      {groupes.map((r) => {
        const l = items.filter((x) => x.rubrique === r.v);
        return l.length ? <div key={r.v} className="sc-livret-groupe"><h4>{r.court}</h4>{l.map((x) => <label key={x.cle} className="sc-choix"><input type="checkbox" checked={choix.includes(x.cle)} onChange={() => bascule(x.cle)} /> <span>{choix.includes(x.cle) ? <b>{choix.indexOf(x.cle) + 1}. </b> : null}{x.nom}</span></label>)}</div> : null;
      })}
      <button type="button" className="pp-bouton" disabled={!!prog} onClick={fabriquer}>{prog ? `Assemblage ${prog}…` : `Créer le livret (${choix.length} chapitre${choix.length > 1 ? "s" : ""})`}</button>
    </div>
  );
}

/* ---------- Écran principal ---------- */
// 3 déc. 2026 (Rebecca) : lecture = espace d'un membre de l'équipe (Jérémy) : les MÊMES documents, sans copie ;
// seulement ceux qui ne sont ni internes, ni en brouillon, ni archivés (indexCommercial), sans rien modifier.
export default function SupportsCommerciaux({ filtreProspect = null, lecture = false }) {
  const indexAdmin = useIndexSupports(!lecture);
  const indexEquipe = useIndexCommercial(lecture);
  const enBase = lecture ? indexEquipe : indexAdmin;
  const config = useConfigSupports();
  const grilles = useGrilles();
  const [rubrique, setRubrique] = useState(filtreProspect ? "arguments" : "");
  const filtreVide = { texte: "", activite: "", type: "", mois: "", favoris: false, cible: "" };
  const [filtre, setFiltre] = useState({ ...filtreVide, activite: (filtreProspect && filtreProspect.activite) || "" });
  const [perso, setPerso] = useState({ prenom: (filtreProspect && filtreProspect.prenom) || "", entreprise: (filtreProspect && filtreProspect.nom) || "", activite: (filtreProspect && filtreProspect.metier) || "" });
  const [choixMode, setChoixMode] = useState(false);
  const [choix, setChoix] = useState([]);
  const [vision, setVision] = useState(null);
  const [actions, setActions] = useState(null);
  const [grille, setGrille] = useState(null);
  const [info, setInfo] = useState("");
  const nettoye = useRef(false);
  const auj = aujourdhuiIsrael();
  // les messages temporaires disparaissent après quelques secondes et au changement de rubrique
  useEffect(() => { if (!info) return undefined; const t = setTimeout(() => setInfo(""), /⚠️|impossible|plein/.test(info) ? 9000 : 5000); return () => clearTimeout(t); }, [info]);
  useEffect(() => { setInfo(""); }, [rubrique]);
  // imports interrompus (plus de 15 min) nettoyés une fois à l'ouverture
  useEffect(() => {
    if (!lecture && enBase && !nettoye.synchro) { nettoye.synchro = true; synchroniserIndexCommercial(enBase).catch(() => {}); }
    if (lecture || nettoye.current || !enBase || !config || !(config.enCours || []).length) return;
    nettoye.current = true;
    nettoyerImports(config, enBase).catch(() => {});
  }, [enBase, config]);
  // catalogues de présentation générés par le site (toujours à jour)
  const generes = useMemo(() => {
    if (!grilles) return [];
    const base = (x) => normaliserSupport({ ...x, rubrique: "catalogues", source: "catalogue", type: "application/pdf", integre: true, statut: "finalise", niveau: "commercial", version: auj });
    return [
      { ...base({ id: "gen_presentation", nom: "Présentation générale", categorie: "Présentation générale de Rebecca Services", activite: "general", ordre: 0 }), genere: () => cataloguePresentation(auj), apercu: logoActivite("general") },
      ...grilles.map((g, i) => ({ ...base({ id: `gen_${g.id}`, nom: `Catalogue ${g.titre}`, categorie: SECTION_CATALOGUE[g.id] || "", activite: g.activite === "coursier" ? "coursier" : g.activite, ordre: i + 1 }), genere: () => catalogueActivite(g, auj), apercu: logoActivite(g.activite) })),
    ];
  }, [grilles, auj]);
  if (enBase === null || config === null) return <p className="tb-note">Chargement de tes supports…</p>;
  // éléments intégrés (kit, textes prêts, catalogues générés) sauf s'ils ont été reclassés (copie dans l'index)
  const kitDocs = KIT_DOCUMENTS.map((k) => ({ ...normaliserSupport(k), apercu: k.apercu }));
  const livrets = LIVRETS_PREPARES.map(([id, nom, ids], i) => {
    const chap = ids.map((x) => [...kitDocs, ...generes].find((d) => d.id === x)).filter(Boolean);
    const aCorriger = chap.filter((d) => d.statut === "brouillon").length;
    return { ...normaliserSupport({ id: `livret_${id}`, nom, rubrique: "livret", categorie: id === "complet" ? "Livret complet" : "Livrets par activité", activite: "general", type: "application/pdf", source: "catalogue", integre: true, version: auj, ordre: i, note: `${chap.length} chapitres${aCorriger ? `, dont ${aCorriger} encore à corriger` : ""}.` }), apercu: logoActivite("general"), genere: () => assemblerLivret(nom, chap.map((d) => ({ nom: d.nom, d })), auj) };
  });
  const integres = [...KIT_INTEGRE.map(normaliserSupport), ...kitDocs, ...MESSAGES_COMMERCIAUX.map(normaliserSupport), ...generes, ...(grilles ? livrets : [])].filter((k) => !enBase.some((d) => d.id === k.id));
  const sources = [...generes, ...kitDocs];
  const tous = [...enBase.map((d) => { const o = sources.find((g) => g.id === d.id); return o ? { ...d, apercu: o.apercu, genere: o.genere, url: o.url || d.url } : d; }), ...integres];
  const garderGrille = async (g) => {
    const f = new File([await grilleAvecLogo(g, auj)], `Grille ${g.titre}.pdf`, { type: "application/pdf" });
    setInfo("Archivage…");
    const r = await envoyerFichier(f, { id: nouvelIdSupport(), nom: `Grille ${g.titre} ${fr(auj)}`, rubrique: "grilles", activite: g.activite || "general", niveau: "commercial", version: auj, source: "grille", forcer: true }, enBase, config);
    setInfo(r.erreur || `✓ Version du ${fr(auj)} archivée.`);
  };
  const action = async (d, quoi) => {
    try {
      if (quoi === "copier") { await navigator.clipboard.writeText(personnaliser(d.texte, perso)); setInfo("📋 Texte copié."); return; }
      if (quoi === "partager" && d.niveau === "interne") { setInfo("🔒 Document interne : il ne s'envoie pas."); return; }
      setInfo("Préparation…");
      if (quoi === "jpg" || quoi === "png") { const p = await pagesEnImages(d, quoi === "png" ? "image/png" : "image/jpeg"); const r = await partager(p); setInfo(r === "annule" ? "" : `🖼 ${p.length} page${p.length > 1 ? "s" : ""} en ${quoi.toUpperCase()}.`); return; }
      const f = await fichierDe(d);
      if (quoi === "telecharger") { telecharger([f]); setInfo("⬇ Téléchargement lancé."); }
      else if (quoi === "imprimer") { imprimer(f.octets, f.type); setInfo(""); }
      else { const r = await partager([f]); setInfo(r === "annule" ? "" : "💬 Fichier prêt (WhatsApp, e-mail, Fichiers)."); }
    } catch (x) { setInfo(x.message || "Action impossible."); }
  };
  const choisis = tous.filter((d) => choix.includes(d.id));
  const partagerChoix = async () => {
    try {
      if (choisis.some((d) => d.niveau === "interne")) { setInfo("🔒 La sélection contient un document interne : retire-le avant d'envoyer."); return; }
      setInfo("Préparation…");
      const f = [];
      for (const d of choisis) f.push(await fichierDe(d));
      const r = await partager(f);
      setInfo(r === "annule" ? "" : `💬 ${f.length} fichier${f.length > 1 ? "s" : ""} prêt${f.length > 1 ? "s" : ""}.`);
    } catch (x) { setInfo(x.message); }
  };
  const ouvrir = (groupe) => (x) => {
    const visibles = groupe.filter((y) => y.source !== "texte" || y.id === x.id);
    setVision({ docs: visibles, depart: Math.max(0, visibles.indexOf(x)) });
  };

  const r = RUBRIQUES.find((x) => x.v === rubrique);
  const avecListe = rubrique && rubrique !== "grilles" && rubrique !== "livret";
  const liste = avecListe ? filtrerSupports(tous, { ...filtre, rubrique }) : [];
  const favoris = filtrerSupports(tous, { favoris: true });
  const filtresActifs = filtre.texte || filtre.activite || filtre.type || filtre.mois || filtre.favoris || filtre.cible;
  const mois = [...new Set(tous.filter((d) => rubrique === "archives" || d.rubrique === rubrique).map((d) => (d.version || "").slice(0, 7)).filter(Boolean))].sort().reverse();
  // catégories : celles de Rebecca, puis celles trouvées sur les documents (rien ne disparaît dans « Autres » par erreur)
  const categoriesDe = (rub, l) => [...new Set([...(config.categories[rub] || []), ...l.map((d) => d.categorie).filter(Boolean)])];
  const groupes = rubrique === "archives" ? classementArchives(liste) : parCategorie(liste, categoriesDe(rubrique, liste));
  const itemsLivret = [
    ...filtrerSupports(tous, { rubrique: "catalogues" }).filter((d) => d.niveau !== "interne" && d.statut === "finalise" && d.source !== "texte").map((d) => ({ cle: d.id, nom: d.nom, rubrique: "catalogues", d })),
    ...filtrerSupports(tous, { rubrique: "publicites" }).filter((d) => d.niveau !== "interne" && d.statut === "finalise").map((d) => ({ cle: d.id, nom: d.nom, rubrique: "publicites", d })),
  ];

  return (
    <section className="sc">
      <div className="sc-entete-ligne">
        <p className="tb-note">🗂️ Réservé à toi : jamais sur une adresse publique. Tu envoies seulement le vrai fichier que tu choisis.</p>
        {filtreProspect && <p className="tb-note">Pour <b>{filtreProspect.nom}</b> : les textes sont déjà personnalisés.</p>}
      </div>
      {info && <p className="sc-info" role="status" onClick={() => setInfo("")}>{info}</p>}

      {!rubrique && (
        <>
          <QrCodesSite />
          <div className="sc-rubriques">
            {RUBRIQUES.map((x) => {
              const n = x.v === "grilles" ? (grilles ? grilles.length : 0) : filtrerSupports(tous, { rubrique: x.v }).length;
              return (
                <button key={x.v} type="button" className="sc-rubrique" onClick={() => { setRubrique(x.v); setChoix([]); setChoixMode(false); setGrille(null); setFiltre(filtreVide); }}>
                  <span className={`sc-ico sc-ico-${x.v}`} aria-hidden="true" />
                  <span className="sc-rubrique-texte"><b>{x.l}</b><small>{x.texte}</small></span>
                  <span className="sc-compte">{n}</span><span className="sc-fleche" aria-hidden="true">›</span>
                </button>
              );
            })}
          </div>
          {favoris.length > 0 && (
            <div className="sc-bloc"><h4>★ Mes favoris</h4>
              <div className="sc-grille-cartes">{favoris.filter((d) => d.source !== "texte").map((d) => <Carte key={d.id} d={d} onOuvrir={ouvrir(favoris)} onMenu={setActions} onAction={action} />)}</div>
              {favoris.filter((d) => d.source === "texte").map((d) => <CarteTexte key={d.id} d={d} perso={perso} onMenu={setActions} onAction={action} />)}
            </div>
          )}
          {!lecture && <Stockage index={enBase} config={config} setInfo={setInfo} />}
        </>
      )}

      {rubrique && (
        <div className="sc-bloc sc-tete">
          <button type="button" className="tdb-retour" onClick={() => { setRubrique(""); setGrille(null); setChoixMode(false); setChoix([]); }}>← Mes supports commerciaux</button>
          <h3 className="sc-titre">{r.l}</h3>
          <p className="tb-note">{r.texte}</p>
        </div>
      )}

      {rubrique === "grilles" && !grille && (
        <div className="sc-bloc">
          {!grilles ? <p className="tb-note">Lecture de tes tarifs actifs…</p> : (
            <div className="sc-rubriques">{grilles.map((g) => (
              <button key={g.id} type="button" className="sc-rubrique" onClick={() => setGrille(g)}>
                <span className="sc-ico sc-ico-grilles" aria-hidden="true" />
                <span className="sc-rubrique-texte"><b>{g.titre}</b><small>{g.sections.length} parties · prix, options et conditions</small></span>
                <span className="sc-fleche" aria-hidden="true">›</span>
              </button>
            ))}</div>
          )}
          {filtrerSupports(tous, { rubrique: "grilles" }).length > 0 && (
            <>
              <h4>Versions enregistrées</h4>
              <div className="sc-grille-cartes">{filtrerSupports(tous, { rubrique: "grilles" }).map((d, i, a) => <Carte key={d.id} d={d} onOuvrir={ouvrir(a)} onMenu={setActions} onAction={action} />)}</div>
            </>
          )}
          <p className="tb-note">Les anciennes grilles fixes sont dans « Documents et archives › Anciennes versions ».</p>
        </div>
      )}
      {rubrique === "grilles" && grille && <GrilleEcran g={grille} auj={auj} onFermer={() => setGrille(null)} onGarder={lecture ? null : garderGrille} setInfo={setInfo} />}

      {rubrique === "livret" && (
        <>
          <Livret items={itemsLivret} setInfo={setInfo} auj={auj} />
          <div className="sc-bloc"><h4>Livrets enregistrés</h4>
            {filtrerSupports(tous, { rubrique: "livret" }).length ? <div className="sc-grille-cartes">{filtrerSupports(tous, { rubrique: "livret" }).map((d, i, a) => <Carte key={d.id} d={d} onOuvrir={ouvrir(a)} onMenu={setActions} onAction={action} />)}</div> : <p className="tb-note">Aucun pour l'instant : crée-le ci-dessus, puis ajoute le PDF ici pour garder cette version.</p>}
          </div>
          {!lecture && <Ajout rubrique="livret" index={enBase} config={config} setInfo={setInfo} auj={auj} />}
        </>
      )}

      {avecListe && (
        <>
          {rubrique === "arguments" && (
            <div className="sc-bloc sc-perso">
              <h4>Personnaliser les textes</h4>
              <div className="sc-filtres-ligne">
                <input placeholder="Prénom" value={perso.prenom} onChange={(e) => setPerso({ ...perso, prenom: e.target.value })} aria-label="Prénom" />
                <input placeholder="Entreprise" value={perso.entreprise} onChange={(e) => setPerso({ ...perso, entreprise: e.target.value })} aria-label="Entreprise" />
                <input placeholder="Activité (ex. coiffure)" value={perso.activite} onChange={(e) => setPerso({ ...perso, activite: e.target.value })} aria-label="Activité" className="pleine" />
              </div>
            </div>
          )}
          {/* 4 déc. 2026, 18 h 17 (Rebecca : « y a pas importer ») : le bloc d'ajout est tout en bas, après la liste ; ce bouton y mène */}
          {!lecture && rubrique !== "archives" && (
            <button type="button" className="pp-bouton" style={{ margin: "0 0 8px" }} onClick={() => { const el = document.getElementById("sc-ajout"); if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); } }}>➕ Ajouter un fichier ou un texte (importer)</button>
          )}
          <div className="sc-bloc sc-filtres">
            <input type="search" placeholder="Rechercher…" value={filtre.texte} onChange={(e) => setFiltre({ ...filtre, texte: e.target.value })} aria-label="Rechercher" />
            <div className="sc-filtres-ligne">
              <select value={filtre.activite} onChange={(e) => setFiltre({ ...filtre, activite: e.target.value })} aria-label="Activité"><option value="">Toutes activités</option>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select>
              {rubrique === "arguments"
                ? <select value={filtre.cible} onChange={(e) => setFiltre({ ...filtre, cible: e.target.value })} aria-label="Pour qui"><option value="">Tous publics</option>{CIBLES.slice(1).map((c) => <option key={c.v} value={c.v}>{c.l}</option>)}</select>
                : <select value={filtre.type} onChange={(e) => setFiltre({ ...filtre, type: e.target.value })} aria-label="Type"><option value="">Tous types</option><option value="pdf">PDF</option><option value="image">Images</option></select>}
              {mois.length > 1 && <select className="pleine" value={filtre.mois} onChange={(e) => setFiltre({ ...filtre, mois: e.target.value })} aria-label="Mois"><option value="">Toutes les dates</option>{mois.map((m) => <option key={m} value={m}>{new Date(`${m}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</option>)}</select>}
            </div>
            <div className="sc-actions">
              <button type="button" className={filtre.favoris ? "pp-bouton" : "bouton-secondaire"} onClick={() => setFiltre({ ...filtre, favoris: !filtre.favoris })}>★ Favoris</button>
              {rubrique !== "arguments" && <button type="button" className={choixMode ? "pp-bouton" : "bouton-secondaire"} onClick={() => { setChoixMode(!choixMode); setChoix([]); }}>{choixMode ? "Terminer" : "☑ Sélectionner"}</button>}
              {filtresActifs && <button type="button" className="bouton-secondaire" onClick={() => setFiltre(filtreVide)}>Effacer</button>}
            </div>
            {choixMode && choix.length > 0 && (
              <div className="sc-actions">
                <button type="button" className="pp-bouton" onClick={partagerChoix}>💬 Envoyer {choix.length} (WhatsApp)</button>
                <button type="button" className="bouton-secondaire" onClick={async () => { const f = []; for (const d of choisis) f.push(await fichierDe(d)); telecharger(f); }}>⬇ Télécharger</button>
                <button type="button" className="bouton-secondaire" onClick={() => setVision({ docs: choisis, depart: 0 })}>▶ Présenter</button>
              </div>
            )}
          </div>
          {groupes.map((g) => {
            const fichiers = g.docs.filter((d) => d.source !== "texte");
            const textes = g.docs.filter((d) => d.source === "texte");
            return (
              <div key={g.categorie} className="sc-bloc">
                <h4>{g.categorie} <span className="sc-nb">{g.docs.length}</span></h4>
                {fichiers.length > 0 && <div className="sc-grille-cartes">{fichiers.map((d) => <Carte key={d.id} d={d} modeChoix={choixMode} choisi={choix.includes(d.id)} onChoisir={(x) => setChoix(choix.includes(x.id) ? choix.filter((y) => y !== x.id) : [...choix, x.id])} onOuvrir={ouvrir(fichiers)} onMenu={setActions} onAction={action} />)}</div>}
                {textes.map((d) => <CarteTexte key={d.id} d={d} perso={perso} onMenu={setActions} onAction={action} />)}
              </div>
            );
          })}
          {!liste.length && <div className="sc-bloc"><p className="tb-note">Rien ici pour l'instant{filtresActifs ? " avec ces filtres" : ""}.</p></div>}
          {!lecture && rubrique !== "archives" && <Ajout key={rubrique} rubrique={rubrique} index={enBase} config={config} setInfo={setInfo} auj={auj} />}
          {!lecture && rubrique !== "archives" && <Categories rubrique={rubrique} config={config} setInfo={setInfo} />}
        </>
      )}

      {vision && <Visionneuse docs={vision.docs} depart={vision.depart} onFermer={() => setVision(null)} />}
      {actions && <Actions key={actions.id} d={actions} index={enBase} config={config} auj={auj} perso={perso} onFermer={() => setActions(null)} onOuvrir={(x) => setVision({ docs: [x], depart: 0 })} onAction={action} setInfo={setInfo} lecture={lecture} />}
      <span hidden>{WHATSAPP_RS}</span>
    </section>
  );
}
