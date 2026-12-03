// MES SUPPORTS COMMERCIAUX v2 (admin, Rebecca seule) — 3 décembre 2026.
// Six rubriques : catalogues de présentation, grilles tarifaires (dynamiques), livret, publicités et visuels,
// arguments et outils, documents et archives. Fichiers : supportsBase.js (stockage découpé, privé, sans forfait payant).
import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";
import { TARIFS } from "./pricing/config.js";
import { CATALOGUE_DEPART, activitesEffectives } from "./pricing/catalogue.js";
import { tarifsStandard } from "./pricing/contratResto.js";
import { useGrilleDigitalPro } from "./components/DigitalPro.jsx";
import { aujourdhuiIsrael } from "./prosBase.js";
import { messageInscrit, messageRelance } from "./pricing/prospection.js";
import {
  ACTIVITES_SUPPORTS, KIT_INTEGRE, NIVEAUX_V2, RUBRIQUES, filtrerSupports, grilleCatalogue, grilleCoursierTransport, grillePdf, grillePros,
  grilleRestaurants, grilleTexte, libelleActivite, nouvelleVersion, parCategorie, prestationsAffichees, typeDoc, normaliserSupport,
} from "./pricing/supportsCommerciaux.js";
import { SEUILS_ALERTE, compteurStockage, enMo, estimationCouts } from "./pricing/stockageSupports.js";
import {
  enregistrerConfig, enregistrerIndex, envoyerFichier, exporterTout, lireFichier, nettoyerImports, nouvelIdSupport, pagesPdf, supprimerFichier,
  useConfigSupports, useIndexSupports, useMiniature,
} from "./supportsBase.js";
import "./supports-commerciaux.css";

const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const extension = (type) => (type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : type === "text/plain" ? "txt" : type === "application/zip" ? "zip" : "jpg");
export const nomFichier = (nom, type) => `${String(nom || "document").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "document"}.${extension(type)}`;

// Partage du VRAI fichier (WhatsApp, e-mail, Fichiers, Imprimer depuis la feuille de partage de l'iPhone), sinon téléchargement
async function partager(fichiers) {
  const f = fichiers.map((x) => new File([x.octets], x.nom, { type: x.type }));
  try {
    if (navigator.canShare && navigator.canShare({ files: f })) { await navigator.share({ files: f }); return "partage"; }
  } catch (e) { if (e && e.name === "AbortError") return "annule"; }
  for (const x of fichiers) {
    const url = URL.createObjectURL(new Blob([x.octets], { type: x.type }));
    const a = document.createElement("a"); a.href = url; a.download = x.nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return "telecharge";
}
// Impression : le document s'ouvre dans un nouvel onglet (sur iPhone : bouton Partager › Imprimer)
function imprimer(octets, type) {
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const w = window.open(url, "_blank");
  if (w && type !== "application/pdf") w.addEventListener("load", () => { try { w.print(); } catch (x) { /* iPhone : Partager › Imprimer */ } });
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
const fichierDe = async (d) => (d.source === "texte"
  ? { octets: new TextEncoder().encode(d.texte), nom: nomFichier(d.nom, "text/plain"), type: "text/plain" }
  : { octets: await lireFichier(d), nom: nomFichier(d.nom, d.type), type: d.type });


// Logo officiel (médaillon) ajouté dans le bandeau noir de la première page des grilles
let logoPng = null;
async function grilleAvecLogo(g, auj) {
  const brut = grillePdf(g, auj);
  try {
    const { PDFDocument } = await import("pdf-lib");
    if (!logoPng) logoPng = new Uint8Array(await (await fetch("/brand/logo-medaillon%20.png")).arrayBuffer());
    const pdf = await PDFDocument.load(brut);
    const img = await pdf.embedPng(logoPng);
    const p = pdf.getPage(0);
    const { width, height } = p.getSize();
    p.drawImage(img, { x: width - 50 - 88, y: height - 99, width: 88, height: 88 });
    return await pdf.save({ useObjectStreams: true });
  } catch (x) { return brut; }
}

/* ---------- Grilles dynamiques (prix ACTIFS du site, pas les valeurs par défaut du code) ---------- */
function useGrilles() {
  const digital = useGrilleDigitalPro();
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
    return [grilleCoursierTransport(TARIFS), grilleRestaurants(tarifsStandard(restos), TARIFS), grillePros(digital), ...["nails", "hair", "slim", "regenx", "epoxy", "digital"].map(cat)].filter(Boolean);
  }, [restos, catalogue, activites, digital]);
}
function GrilleEcran({ g, onFermer, auj, onGarder, setInfo }) {
  const pdf = async () => { const r = await partager([{ octets: await grilleAvecLogo(g, auj), nom: nomFichier(`Rebecca-Services-${g.titre}-${auj}`, "application/pdf"), type: "application/pdf" }]); if (r !== "annule") setInfo("📄 Grille prête."); };
  const copier = async () => { try { await navigator.clipboard.writeText(grilleTexte(g, auj)); setInfo("📋 Grille copiée en texte."); } catch (x) { setInfo("Copie impossible."); } };
  const interne = g.activite === "regenx";
  return (
    <div className="sc-bloc">
      <button type="button" className="tdb-retour" onClick={onFermer}>← Grilles tarifaires</button>
      <h3 className="sc-titre">{g.titre}</h3>
      <p className="sc-niveau">{interne ? "🔒 Interne : protocoles confidentiels, ne pas envoyer tel quel" : "Communicable au client"} · tarifs actifs du site au {fr(auj)}</p>
      <div className="sc-actions">
        <button type="button" className="pp-bouton" onClick={pdf}>📄 PDF / WhatsApp</button>
        <button type="button" className="bouton-secondaire" onClick={async () => imprimer(await grilleAvecLogo(g, auj), "application/pdf")}>🖨 Imprimer</button>
        <button type="button" className="bouton-secondaire" onClick={copier}>📋 Copier le texte</button>
        <button type="button" className="bouton-secondaire" onClick={() => onGarder(g)}>💾 Archiver cette version</button>
      </div>
      {g.sections.filter((s) => s.lignes.length || s.notes.length).map((s) => (
        <div key={s.titre} className="sc-grille-section">
          <h4>{s.titre}</h4>
          {s.lignes.length > 0 && <table className="sc-grille"><tbody>{s.lignes.map((l, i) => <tr key={i}><td>{l.libelle}</td><td>{l.valeur}</td></tr>)}</tbody></table>}
          {s.notes.map((n, i) => <p key={i} className="tb-note">{n}</p>)}
        </div>
      ))}
      <p className="tb-note">Les publicités et visuels ne portent jamais de prix : ils renvoient au site.</p>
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
            const o = await lireFichier(d);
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

/* ---------- Carte d'un support (miniature + actions) ---------- */
function Carte({ d, choisi, modeChoix, onChoisir, onOuvrir, onMenu }) {
  const mini = useMiniature(d);
  const t = typeDoc(d);
  return (
    <article className={"sc-carte" + (choisi ? " choisi" : "")}>
      <button type="button" className="sc-mini" onClick={() => (modeChoix ? onChoisir(d) : onOuvrir(d))} aria-label={`Ouvrir ${d.nom}`}>
        {mini ? <img src={mini} alt="" loading="lazy" /> : t === "texte" ? <span className="sc-mini-texte">{(d.texte || "").slice(0, 140)}</span> : <span className="sc-mini-vide">{t === "pdf" ? "PDF" : "IMG"}</span>}
        {d.favori && <span className="sc-etoile" aria-label="Favori">★</span>}
        {modeChoix && <span className="sc-coche">{choisi ? "✓" : ""}</span>}
      </button>
      <div className="sc-carte-texte">
        <b>{d.nom}</b>
        <small>{libelleActivite(d.activite)}{d.version ? ` · ${fr(d.version)}` : ""}{d.numero > 1 ? ` · v${d.numero}` : ""}{d.statut === "brouillon" ? " · brouillon" : ""}{d.niveau === "interne" ? " · 🔒" : ""}</small>
      </div>
      {!modeChoix && <button type="button" className="sc-plus" onClick={() => onMenu(d)} aria-label={`Actions pour ${d.nom}`}>•••</button>}
    </article>
  );
}

/* ---------- Fiche d'actions d'un support ---------- */
function Actions({ d, index, config, onFermer, onOuvrir, setInfo, auj }) {
  const [f, setF] = useState(d);
  const [envoi, setEnvoi] = useState("");
  const remplacer = useRef(null);
  const integre = d.integre;
  // un élément intégré (kit, modèle de message) reclassé devient une entrée de l'index qui le masque
  const maj = async (patch, msg) => {
    const ligne = { ...d, ...patch, integre: false, stockage: d.url ? "site" : d.stockage };
    const existe = index.some((x) => x.id === d.id);
    await enregistrerIndex(existe ? index.map((x) => (x.id === d.id ? { ...x, ...patch } : x)) : [ligne, ...index]);
    setInfo(msg);
    onFermer();
  };
  const cats = config.categories[f.rubrique] || [];
  return (
    <div className="sc-fiche" role="dialog" aria-modal="true" aria-label={d.nom}>
      <div className="sc-fiche-int">
        <button type="button" className="tdb-retour" onClick={onFermer}>← Retour</button>
        <h3 className="sc-titre">{d.nom}</h3>
        <div className="sc-actions">
          <button type="button" className="pp-bouton" onClick={() => { onFermer(); onOuvrir(d); }}>👁 Plein écran</button>
          <button type="button" className="bouton-secondaire" onClick={async () => { try { const r = await partager([await fichierDe(d)]); setInfo(r === "annule" ? "" : "📤 Fichier prêt (WhatsApp, e-mail, Fichiers)."); } catch (x) { setInfo(x.message); } }}>📤 Partager / WhatsApp</button>
          <button type="button" className="bouton-secondaire" onClick={async () => { try { const x = await fichierDe(d); imprimer(x.octets, x.type); } catch (e) { setInfo(e.message); } }}>🖨 Imprimer</button>
          {d.source === "texte" && <button type="button" className="bouton-secondaire" onClick={async () => { try { await navigator.clipboard.writeText(d.texte); setInfo("📋 Texte copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier</button>}
          <button type="button" className="bouton-secondaire" onClick={() => maj({ favori: !d.favori }, d.favori ? "Retiré des favoris." : "★ Ajouté aux favoris.")}>{d.favori ? "☆ Retirer des favoris" : "★ Favori"}</button>
        </div>
        <h4>Classement</h4>
        <label className="champ"><span>Titre</span><input value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></label>
        <label className="champ"><span>Rubrique (déplacer)</span><select value={f.rubrique} onChange={(e) => setF({ ...f, rubrique: e.target.value, categorie: "" })}>{RUBRIQUES.filter((r) => r.v !== "archives").map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}</select></label>
        <label className="champ"><span>Catégorie</span><select value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ"><span>Activité</span><select value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })}>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
        <label className="champ"><span>Niveau</span><select value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}>{NIVEAUX_V2.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select></label>
        <label className="champ"><span>Statut</span><select value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}><option value="finalise">Finalisé</option><option value="brouillon">Brouillon</option></select></label>
        <label className="champ"><span>Ordre d'affichage (1 = en premier)</span><input type="number" inputMode="numeric" value={f.ordre === 999 ? "" : f.ordre} onChange={(e) => setF({ ...f, ordre: e.target.value === "" ? 999 : Number(e.target.value) })} /></label>
        {d.source === "texte" && <label className="champ"><span>Texte</span><textarea rows={6} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} /></label>}
        <div className="sc-actions">
          <button type="button" className="pp-bouton" onClick={() => maj({ nom: f.nom, rubrique: f.rubrique, categorie: f.categorie, activite: f.activite, niveau: f.niveau, statut: f.statut, ordre: f.ordre, texte: f.texte }, "✓ Enregistré.")}>Enregistrer</button>
          {!integre && d.source !== "texte" && <button type="button" className="bouton-secondaire" disabled={!!envoi} onClick={() => remplacer.current && remplacer.current.click()}>{envoi || "🔄 Remplacer (nouvelle version)"}</button>}
          <button type="button" className="bouton-secondaire" onClick={() => maj({ archive: !d.archive }, d.archive ? "Sorti des archives." : "🗄 Archivé (dans Documents et archives).")}>{d.archive ? "Sortir des archives" : "🗄 Archiver"}</button>
          {!integre && <button type="button" className="bouton-secondaire sc-danger" onClick={async () => { if (!window.confirm(`Supprimer définitivement « ${d.nom} » (fichier et tous ses morceaux) ?`)) return; await supprimerFichier(d, index); setInfo("🗑 Supprimé."); onFermer(); }}>🗑 Supprimer</button>}
        </div>
        <input ref={remplacer} type="file" hidden accept="application/pdf,image/*" onChange={async (e) => {
          const x = e.target.files && e.target.files[0]; if (!x) return;
          setEnvoi("Envoi…");
          const r = await envoyerFichier(x, { ...nouvelleVersion(d, { id: nouvelIdSupport(), version: auj }), forcer: true }, index.map((y) => (y.id === d.id ? { ...y, archive: true } : y)), config, (p) => setEnvoi(`Envoi ${p} %`));
          setEnvoi("");
          setInfo(r.erreur || `✓ Version ${(d.numero || 1) + 1} enregistrée ; l'ancienne est dans Documents et archives.`);
          if (r.doc) onFermer();
        }} />
        <p className="tb-note">{d.url ? "Visuel du kit commercial (sans prix), intégré au site." : d.source === "texte" ? "Texte privé, lisible par toi seule." : `Stocké de façon privée (${enMo(d.octets)}, ${d.morceaux || 1} morceau${d.morceaux > 1 ? "x" : ""}), lisible par toi seule.`}</p>
      </div>
    </div>
  );
}

/* ---------- Ajout (plusieurs fichiers à la fois, ou un texte) ---------- */
function Ajout({ rubrique, index, config, setInfo, auj }) {
  const [meta, setMeta] = useState({ categorie: "", activite: "general", niveau: rubrique === "publicites" ? "public" : "commercial", statut: "finalise" });
  const [fichiers, setFichiers] = useState([]);
  const [texte, setTexte] = useState({ nom: "", texte: "" });
  const [envoi, setEnvoi] = useState("");
  const champ = useRef(null);
  const cats = config.categories[rubrique] || [];
  const envoyer = async () => {
    let l = index;
    let ajoutes = 0;
    for (let i = 0; i < fichiers.length; i++) {
      const x = fichiers[i];
      const etiquette = `${i + 1}/${fichiers.length} · ${x.name}`;
      setEnvoi(etiquette);
      const r = await envoyerFichier(x, { ...meta, id: nouvelIdSupport(), nom: x.name.replace(/\.[a-z0-9]+$/i, ""), rubrique, version: auj }, l, config, (p) => setEnvoi(`${etiquette} · ${p} %`));
      if (r.doublon) setInfo(`« ${x.name} » existe déjà (${r.doublon.nom}) : non ajouté.`);
      else if (r.erreur) { setInfo(r.erreur); break; }
      else { l = [r.doc, ...l]; ajoutes++; }
    }
    setEnvoi(""); setFichiers([]);
    if (champ.current) champ.current.value = "";
    if (ajoutes) setInfo(`✓ ${ajoutes} fichier${ajoutes > 1 ? "s" : ""} ajouté${ajoutes > 1 ? "s" : ""}.`);
  };
  const ajouterTexte = async () => {
    if (!texte.nom.trim() || !texte.texte.trim()) { setInfo("Titre et texte obligatoires."); return; }
    await enregistrerIndex([normaliserSupport({ ...meta, id: nouvelIdSupport(), nom: texte.nom.trim(), texte: texte.texte, rubrique, source: "texte", type: "text/plain", version: auj, creeLeMs: Date.now() }), ...index]);
    setTexte({ nom: "", texte: "" }); setInfo("✓ Texte ajouté.");
  };
  return (
    <details className="sc-bloc sc-ajout">
      <summary>➕ Ajouter dans cette rubrique</summary>
      <label className="champ"><span>Catégorie</span><select value={meta.categorie} onChange={(e) => setMeta({ ...meta, categorie: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="champ"><span>Activité</span><select value={meta.activite} onChange={(e) => setMeta({ ...meta, activite: e.target.value })}>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
      <label className="champ"><span>Niveau</span><select value={meta.niveau} onChange={(e) => setMeta({ ...meta, niveau: e.target.value })}>{NIVEAUX_V2.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select></label>
      <label className="champ"><span>Statut</span><select value={meta.statut} onChange={(e) => setMeta({ ...meta, statut: e.target.value })}><option value="finalise">Finalisé</option><option value="brouillon">Brouillon</option></select></label>
      {rubrique === "arguments" && (
        <>
          <label className="champ"><span>Titre du texte</span><input value={texte.nom} onChange={(e) => setTexte({ ...texte, nom: e.target.value })} /></label>
          <label className="champ"><span>Texte (message, argument, réponse à une objection…)</span><textarea rows={5} value={texte.texte} onChange={(e) => setTexte({ ...texte, texte: e.target.value })} /></label>
          <button type="button" className="pp-bouton" onClick={ajouterTexte}>Ajouter le texte</button>
          <p className="tb-note">Ou un fichier :</p>
        </>
      )}
      <label className="champ"><span>Fichiers (PDF, JPG, PNG — plusieurs à la fois)</span><input ref={champ} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFichiers([...(e.target.files || [])])} /></label>
      {fichiers.length > 0 && <button type="button" className="pp-bouton" disabled={!!envoi} onClick={envoyer}>{envoi ? `Envoi ${envoi}` : `Importer ${fichiers.length} fichier${fichiers.length > 1 ? "s" : ""}`}</button>}
      <p className="tb-note">Images compressées automatiquement sans perte visible, doublons détectés, 25 Mo au plus par fichier.</p>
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
  return (
    <div className={"sc-bloc sc-stockage" + (c.alerte ? ` alerte-${c.alerte}` : "")}>
      <h4>Mon espace de stockage</h4>
      <div className="sc-jauge" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.pct} aria-label="Stockage utilisé"><span style={{ width: `${Math.min(100, c.pct)}%` }} /></div>
      <p className="tb-note"><b>{enMo(c.utilise)}</b> sur {enMo(c.plafond)} réservés à tes supports ({c.pct} %). Le reste de la base gratuite (au moins 400 Mo) reste toujours libre pour les réservations, commandes et inscriptions.</p>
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

/* ---------- Livret : sommaire, chapitres, PDF assemblé ---------- */
function Livret({ index, grilles, setInfo, auj }) {
  const [choix, setChoix] = useState([]);
  const [prog, setProg] = useState("");
  const finalises = index.filter((d) => !d.archive && d.statut === "finalise" && d.niveau !== "interne" && d.source !== "texte" && d.rubrique !== "livret");
  const items = [...(grilles || []).filter((g) => g.activite !== "regenx").map((g) => ({ cle: "g_" + g.id, nom: `Grille · ${g.titre}`, rubrique: "grilles", g })), ...finalises.map((d) => ({ cle: d.id, nom: d.nom, rubrique: d.rubrique, d }))];
  const bascule = (k) => setChoix(choix.includes(k) ? choix.filter((x) => x !== k) : [...choix, k]);
  const fabriquer = async () => {
    const liste = choix.map((k) => items.find((x) => x.cle === k)).filter(Boolean);
    if (!liste.length) { setInfo("Choisis au moins un chapitre."); return; }
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
      const normal = await pdf.embedFont(StandardFonts.Helvetica);
      const W = 595.28, H = 841.89;
      const propre = (t) => String(t).replace(/[’‘]/g, "'").replace(/[«»]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\xFF]/g, "");
      const couv = pdf.addPage([W, H]);
      couv.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.031, 0.027, 0.035) });
      couv.drawRectangle({ x: 40, y: 40, width: W - 80, height: H - 80, borderColor: rgb(0.79, 0.62, 0.42), borderWidth: 0.8 });
      try { const logo = await pdf.embedPng(new Uint8Array(await (await fetch("/brand/logo-medaillon%20.png")).arrayBuffer())); couv.drawImage(logo, { x: W / 2 - 120, y: H - 400, width: 240, height: 240 }); } catch (x) { /* logo facultatif */ }
      const centre = (p, t, y, size, font, color) => p.drawText(t, { x: (W - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color });
      centre(couv, "Rebecca Services", 330, 34, gras, rgb(0.98, 0.96, 0.95));
      centre(couv, "Livret commercial", 296, 16, normal, rgb(0.91, 0.66, 0.71));
      centre(couv, fr(auj), 272, 11, normal, rgb(0.79, 0.62, 0.42));
      centre(couv, "rebeccaservices.com", 80, 11, normal, rgb(0.79, 0.62, 0.42));
      const som = pdf.addPage([W, H]);
      const debuts = [];
      for (let i = 0; i < liste.length; i++) {
        const x = liste[i];
        setProg(`${i + 1}/${liste.length}`);
        debuts.push(pdf.getPageCount() + 1);
        const o = x.g ? await grilleAvecLogo(x.g, auj) : await lireFichier(x.d);
        const type = x.g ? "application/pdf" : x.d.type;
        if (type === "application/pdf") { const src = await PDFDocument.load(o, { ignoreEncryption: true }); (await pdf.copyPages(src, src.getPageIndices())).forEach((p) => pdf.addPage(p)); }
        else {
          const img = type === "image/png" ? await pdf.embedPng(o) : await pdf.embedJpg(o);
          const k = Math.min((W - 40) / img.width, (H - 40) / img.height);
          const p = pdf.addPage([W, H]);
          p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.031, 0.027, 0.035) });
          p.drawImage(img, { x: (W - img.width * k) / 2, y: (H - img.height * k) / 2, width: img.width * k, height: img.height * k });
        }
      }
      som.drawText("Sommaire", { x: 60, y: H - 100, size: 26, font: gras, color: rgb(0.08, 0.07, 0.08) });
      som.drawLine({ start: { x: 60, y: H - 114 }, end: { x: W - 60, y: H - 114 }, thickness: 0.8, color: rgb(0.79, 0.62, 0.42) });
      liste.forEach((x, i) => {
        const y = H - 150 - i * 24;
        if (y < 60) return;
        som.drawText(propre(`${i + 1}. ${x.nom}`).slice(0, 70), { x: 60, y, size: 12, font: normal, color: rgb(0.1, 0.1, 0.1) });
        const n = `p. ${debuts[i]}`;
        som.drawText(n, { x: W - 60 - normal.widthOfTextAtSize(n, 12), y, size: 12, font: normal, color: rgb(0.5, 0.42, 0.36) });
      });
      const total = pdf.getPageCount();
      pdf.getPages().forEach((p, i) => { if (i > 0) p.drawText(`${i + 1} / ${total}`, { x: W - 70, y: 18, size: 8, font: normal, color: rgb(0.55, 0.5, 0.5) }); });
      const octets = await pdf.save({ useObjectStreams: true });
      setProg("");
      const r = await partager([{ octets, nom: `Livret-Rebecca-Services-${auj}.pdf`, type: "application/pdf" }]);
      setInfo(r === "annule" ? "" : `📘 Livret prêt (${total} pages). Tu peux aussi l'ajouter ci-dessous dans « Livrets enregistrés ».`);
    } catch (x) { setProg(""); setInfo(`Livret impossible : ${x.message}`); }
  };
  const groupes = [{ v: "grilles", court: "Grilles tarifaires" }, ...RUBRIQUES.filter((r) => !["grilles", "livret"].includes(r.v))];
  return (
    <div className="sc-bloc">
      <p className="tb-note">Coche les chapitres dans l'ordre voulu (documents finalisés et grilles du site ; jamais l'interne). Couverture avec logo, sommaire et numéros de page sont ajoutés automatiquement.</p>
      <div className="sc-actions"><button type="button" className="bouton-secondaire" onClick={() => setChoix(items.map((x) => x.cle))}>Tout choisir</button><button type="button" className="bouton-secondaire" onClick={() => setChoix([])}>Tout retirer</button></div>
      {groupes.map((r) => {
        const l = items.filter((x) => x.rubrique === r.v);
        return l.length ? <div key={r.v} className="sc-livret-groupe"><h4>{r.court}</h4>{l.map((x) => <label key={x.cle} className="sc-choix"><input type="checkbox" checked={choix.includes(x.cle)} onChange={() => bascule(x.cle)} /> <span>{choix.includes(x.cle) ? <b>{choix.indexOf(x.cle) + 1}. </b> : null}{x.nom}</span></label>)}</div> : null;
      })}
      <button type="button" className="pp-bouton" disabled={!!prog} onClick={fabriquer}>{prog ? `Assemblage ${prog}…` : `📘 Créer le livret (${choix.length} chapitre${choix.length > 1 ? "s" : ""})`}</button>
    </div>
  );
}

/* ---------- Modèles de messages du site (rubrique Arguments et outils, sans prix) ---------- */
const MODELES = () => [
  { id: "modele_inscrit", nom: "Message aux inscrits gratuits de l'annuaire", categorie: "Message WhatsApp", texte: messageInscrit({ contact: "[prénom]", nom: "", interets: [] }) },
  { id: "modele_relance1", nom: "Relance J+3", categorie: "Message de relance", texte: messageRelance({ contact: "[prénom]", nom: "", formuleProposee: "" }, 1) },
  { id: "modele_relance2", nom: "Relance J+10 (dernière)", categorie: "Message de relance", texte: messageRelance({ contact: "[prénom]", nom: "", formuleProposee: "" }, 2) },
].map((m) => normaliserSupport({ ...m, rubrique: "arguments", activite: "general", niveau: "commercial", source: "texte", type: "text/plain", integre: true, statut: "finalise" }));

/* ---------- Écran principal ---------- */
export default function SupportsCommerciaux({ filtreProspect = null }) {
  const enBase = useIndexSupports();
  const config = useConfigSupports();
  const grilles = useGrilles();
  const [rubrique, setRubrique] = useState("");
  const [filtre, setFiltre] = useState({ texte: "", activite: (filtreProspect && filtreProspect.activite) || "", type: "", mois: "", favoris: false });
  const [choixMode, setChoixMode] = useState(false);
  const [choix, setChoix] = useState([]);
  const [vision, setVision] = useState(null);
  const [actions, setActions] = useState(null);
  const [grille, setGrille] = useState(null);
  const [info, setInfo] = useState("");
  const nettoye = useRef(false);
  const auj = aujourdhuiIsrael();
  // imports interrompus (plus de 15 min) nettoyés une fois à l'ouverture
  useEffect(() => {
    if (nettoye.current || !enBase || !config || !(config.enCours || []).length) return;
    nettoye.current = true;
    nettoyerImports(config, enBase).catch(() => {});
  }, [enBase, config]);
  if (enBase === null || config === null) return <p className="tb-note">Chargement de tes supports…</p>;
  // éléments intégrés (kit commercial, modèles de messages) sauf s'ils ont été reclassés (copie dans l'index)
  const integres = [...KIT_INTEGRE.map(normaliserSupport), ...MODELES()].filter((k) => !enBase.some((d) => d.id === k.id));
  const tous = [...enBase, ...integres];
  const garderGrille = async (g) => {
    const f = new File([await grilleAvecLogo(g, auj)], `Grille ${g.titre}.pdf`, { type: "application/pdf" });
    setInfo("Archivage…");
    const r = await envoyerFichier(f, { id: nouvelIdSupport(), nom: `Grille ${g.titre} ${fr(auj)}`, rubrique: "grilles", activite: g.activite || "general", niveau: g.activite === "regenx" ? "interne" : "commercial", version: auj, source: "grille", forcer: true }, enBase, config);
    setInfo(r.erreur || `✓ Version du ${fr(auj)} archivée.`);
  };
  const choisis = tous.filter((d) => choix.includes(d.id));
  const partagerChoix = async () => {
    try {
      setInfo("Préparation…");
      const f = [];
      for (const d of choisis) f.push(await fichierDe(d));
      const r = await partager(f);
      setInfo(r === "annule" ? "" : `📤 ${f.length} fichier${f.length > 1 ? "s" : ""} prêt${f.length > 1 ? "s" : ""}.`);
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
  const filtresActifs = filtre.texte || filtre.activite || filtre.type || filtre.mois || filtre.favoris;

  return (
    <section className="sc">
      <div className="sc-bloc sc-entete">
        <p className="tb-note">🗂️ Réservé à toi : jamais sur une adresse publique. Tu partages seulement le vrai fichier que tu choisis.</p>
        {filtreProspect && <p className="tb-note">Pour <b>{filtreProspect.nom}</b>{filtreProspect.activite ? ` : supports « ${libelleActivite(filtreProspect.activite)} »` : ""}.</p>}
        {info && <p className="sc-info" role="status">{info}</p>}
      </div>

      {!rubrique && (
        <>
          <div className="sc-rubriques">
            {RUBRIQUES.map((x) => {
              const n = x.v === "grilles" ? (grilles ? grilles.length : 0) : x.v === "livret" ? filtrerSupports(tous, { rubrique: "livret" }).length : filtrerSupports(tous, { rubrique: x.v }).length;
              return (
                <button key={x.v} type="button" className="sc-rubrique" onClick={() => { setRubrique(x.v); setChoix([]); setChoixMode(false); setGrille(null); }}>
                  <span className={`sc-ico sc-ico-${x.v}`} aria-hidden="true" />
                  <span className="sc-rubrique-texte"><b>{x.l}</b><small>{x.texte}</small></span>
                  <span className="sc-compte">{n}</span><span className="sc-fleche" aria-hidden="true">›</span>
                </button>
              );
            })}
          </div>
          {favoris.length > 0 && (
            <div className="sc-bloc"><h4>★ Mes favoris</h4>
              <div className="sc-grille-cartes">{favoris.map((d) => <Carte key={d.id} d={d} onOuvrir={ouvrir(favoris)} onMenu={setActions} />)}</div>
            </div>
          )}
          <Stockage index={enBase} config={config} setInfo={setInfo} />
        </>
      )}

      {rubrique && (
        <div className="sc-bloc">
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
                <span className="sc-rubrique-texte"><b>{g.titre}</b><small>{g.activite === "regenx" ? "🔒 Interne · " : ""}{g.sections.reduce((n, s) => n + s.lignes.length, 0)} lignes · tarifs actifs</small></span>
                <span className="sc-fleche" aria-hidden="true">›</span>
              </button>
            ))}</div>
          )}
          {filtrerSupports(tous, { rubrique: "grilles" }).length > 0 && (
            <>
              <h4>Versions archivées</h4>
              <div className="sc-grille-cartes">{filtrerSupports(tous, { rubrique: "grilles" }).map((d, i, a) => <Carte key={d.id} d={d} onOuvrir={ouvrir(a)} onMenu={setActions} />)}</div>
            </>
          )}
        </div>
      )}
      {rubrique === "grilles" && grille && <GrilleEcran g={grille} auj={auj} onFermer={() => setGrille(null)} onGarder={garderGrille} setInfo={setInfo} />}

      {rubrique === "livret" && (
        <>
          <Livret index={tous} grilles={grilles} setInfo={setInfo} auj={auj} />
          <div className="sc-bloc"><h4>Livrets enregistrés</h4>
            {filtrerSupports(tous, { rubrique: "livret" }).length ? <div className="sc-grille-cartes">{filtrerSupports(tous, { rubrique: "livret" }).map((d, i, a) => <Carte key={d.id} d={d} onOuvrir={ouvrir(a)} onMenu={setActions} />)}</div> : <p className="tb-note">Aucun pour l'instant : crée-le ci-dessus puis ajoute le PDF ici pour le garder.</p>}
          </div>
          <Ajout rubrique="livret" index={enBase} config={config} setInfo={setInfo} auj={auj} />
        </>
      )}

      {avecListe && (
        <>
          <div className="sc-bloc sc-filtres">
            <input type="search" placeholder="Rechercher…" value={filtre.texte} onChange={(e) => setFiltre({ ...filtre, texte: e.target.value })} aria-label="Rechercher" />
            <div className="sc-filtres-ligne">
              <select value={filtre.activite} onChange={(e) => setFiltre({ ...filtre, activite: e.target.value })} aria-label="Activité"><option value="">Toutes activités</option>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select>
              <select value={filtre.type} onChange={(e) => setFiltre({ ...filtre, type: e.target.value })} aria-label="Type"><option value="">Tous types</option><option value="pdf">PDF</option><option value="image">Images</option><option value="texte">Textes</option></select>
              <input type="month" value={filtre.mois} onChange={(e) => setFiltre({ ...filtre, mois: e.target.value })} aria-label="Mois" />
            </div>
            <div className="sc-actions">
              <button type="button" className={filtre.favoris ? "pp-bouton" : "bouton-secondaire"} onClick={() => setFiltre({ ...filtre, favoris: !filtre.favoris })}>★ Favoris</button>
              <button type="button" className={choixMode ? "pp-bouton" : "bouton-secondaire"} onClick={() => { setChoixMode(!choixMode); setChoix([]); }}>{choixMode ? "Terminer" : "☑ Sélectionner"}</button>
              {filtresActifs && <button type="button" className="bouton-secondaire" onClick={() => setFiltre({ texte: "", activite: "", type: "", mois: "", favoris: false })}>Effacer</button>}
            </div>
            {choixMode && choix.length > 0 && (
              <div className="sc-actions">
                <button type="button" className="pp-bouton" onClick={partagerChoix}>📤 Partager {choix.length} (WhatsApp)</button>
                <button type="button" className="bouton-secondaire" onClick={() => setVision({ docs: choisis, depart: 0 })}>▶ Présenter</button>
              </div>
            )}
          </div>
          {(rubrique === "archives" ? [{ categorie: "Archivés (anciennes versions et retirés)", docs: liste.filter((d) => d.archive) }, ...RUBRIQUES.filter((x) => x.v !== "archives").map((x) => ({ categorie: x.l, docs: liste.filter((d) => !d.archive && d.rubrique === x.v) }))].filter((g) => g.docs.length) : parCategorie(liste, config.categories[rubrique] || [])).map((g) => (
            <div key={g.categorie} className="sc-bloc">
              <h4>{g.categorie} <span className="sc-nb">{g.docs.length}</span></h4>
              <div className="sc-grille-cartes">{g.docs.map((d) => <Carte key={d.id} d={d} modeChoix={choixMode} choisi={choix.includes(d.id)} onChoisir={(x) => setChoix(choix.includes(x.id) ? choix.filter((y) => y !== x.id) : [...choix, x.id])} onOuvrir={ouvrir(g.docs)} onMenu={setActions} />)}</div>
            </div>
          ))}
          {!liste.length && <div className="sc-bloc"><p className="tb-note">Rien ici pour l'instant{filtresActifs ? " avec ces filtres" : ""}.</p></div>}
          {rubrique !== "archives" && <Ajout key={rubrique} rubrique={rubrique} index={enBase} config={config} setInfo={setInfo} auj={auj} />}
          {rubrique !== "archives" && <Categories rubrique={rubrique} config={config} setInfo={setInfo} />}
        </>
      )}

      {vision && <Visionneuse docs={vision.docs} depart={vision.depart} onFermer={() => setVision(null)} />}
      {actions && <Actions key={actions.id} d={actions} index={enBase} config={config} auj={auj} onFermer={() => setActions(null)} onOuvrir={(x) => setVision({ docs: [x], depart: 0 })} setInfo={setInfo} />}
    </section>
  );
}
