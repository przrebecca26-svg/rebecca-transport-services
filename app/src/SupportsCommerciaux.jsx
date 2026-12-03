// MES SUPPORTS COMMERCIAUX (admin, Rebecca seule) - 3 decembre 2026. Logique : pricing/supportsCommerciaux.js.
// Donnees : collection supportsCommerciaux (regles v43 : Rebecca seule). « index » = la liste (sans les fichiers) ;
// « f_<id> » = un fichier, lu seulement quand Rebecca l'ouvre (la liste reste legere sur l'iPhone).
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { TARIFS } from "./pricing/config.js";
import { CATALOGUE_DEPART, activitesEffectives } from "./pricing/catalogue.js";
import { tarifsStandard } from "./pricing/contratResto.js";
import { useGrilleDigitalPro } from "./components/DigitalPro.jsx";
import { aujourdhuiIsrael } from "./prosBase.js";
import { lireProspects } from "./pricing/prospection.js";
import {
  ACTIVITES_SUPPORTS, NIVEAUX, grilleTexte, depuisBase64, enBase64, erreurFichier, filtrerSupports, grilleCatalogue, grilleCoursierTransport, grillePdf,
  grillePros, grilleRestaurants, libelleActivite, libelleNiveau, normaliserSupport, parActivite, prestationsAffichees,
} from "./pricing/supportsCommerciaux.js";

const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const ko = (o) => `${Math.max(1, Math.round(o / 1024))} Ko`;
const nouvelId = () => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
const nomFichier = (nom, type) => `${String(nom || "document").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-|-$/g, "")}.${type === "application/pdf" ? "pdf" : type === "image/png" ? "png" : "jpg"}`;

// Feuille de partage de l'iPhone (WhatsApp, Fichiers, e-mail), sinon téléchargement
async function partagerFichier(octets, nom, type) {
  const f = typeof File !== "undefined" ? new File([octets], nom, { type }) : null;
  try {
    if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nom }); return "partage"; }
  } catch (e) { if (e && e.name === "AbortError") return "annule"; }
  const url = URL.createObjectURL(new Blob([octets], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return "telecharge";
}

function useIndex() {
  const [l, setL] = useState(null);
  useEffect(() => onSnapshot(doc(db, "supportsCommerciaux", "index"), (s) => {
    try { setL((JSON.parse((s.exists() && s.data().json) || "[]") || []).map(normaliserSupport)); } catch (x) { setL([]); }
  }, () => setL([])), []);
  return l;
}
const enregistrerIndex = (liste) => setDoc(doc(db, "supportsCommerciaux", "index"), { json: JSON.stringify(liste.map((d) => ({ ...normaliserSupport(d), donnees: "" }))), majLe: serverTimestamp() });

/* ---------- Mes grilles (vrais tarifs du site) ---------- */
function MesGrilles({ index, auj }) {
  const digital = useGrilleDigitalPro();
  const [reglageRestos, setReglageRestos] = useState(null);
  const [catalogue, setCatalogue] = useState(null);
  const [activites, setActivites] = useState([]);
  const [info, setInfo] = useState("");
  useEffect(() => onSnapshot(doc(db, "reglages", "restos"), (s) => setReglageRestos(s.exists() ? s.data() : {}), () => setReglageRestos({})), []);
  useEffect(() => onSnapshot(collection(db, "catalogue"), (s) => setCatalogue(s.docs.map((x) => ({ id: x.id, ...x.data() }))), () => setCatalogue([])), []);
  useEffect(() => onSnapshot(collection(db, "activites"), (s) => setActivites(s.docs.map((x) => ({ id: x.id, ...x.data() }))), () => setActivites([])), []);
  const grilles = useMemo(() => {
    if (!reglageRestos || !catalogue) return null;
    const acts = activitesEffectives(activites);
    const cat = (id) => {
      const a = acts.find((x) => x.id === id) || { nom: id, ajustementPourcent: 0 };
      const p = prestationsAffichees(id, catalogue, CATALOGUE_DEPART);
      return p.length ? grilleCatalogue(id, a.nom, p, a.ajustementPourcent || 0, a) : null;
    };
    return [grilleCoursierTransport(TARIFS), grilleRestaurants(tarifsStandard(reglageRestos), TARIFS), grillePros(digital), ...["nails", "hair", "slim", "regenx", "epoxy", "digital"].map(cat)].filter(Boolean);
  }, [reglageRestos, catalogue, activites, digital]);
  if (!grilles) return <div className="pp-bloc"><p className="tb-note">Lecture de tes tarifs…</p></div>;
  const exporter = async (g) => {
    const r = await partagerFichier(grillePdf(g, auj), nomFichier(`Rebecca-Services-${g.titre}-${auj}`, "application/pdf"), "application/pdf");
    setInfo(r === "annule" ? "" : `📄 Grille « ${g.titre} » prête.`);
  };
  // 3 déc. 2026 : version texte copiable (une grille, ou toutes d'un coup) pour ChatGPT ou WhatsApp
  const copier = async (texte, quoi) => {
    try { await navigator.clipboard.writeText(texte); setInfo(`📋 ${quoi} copié : colle-le où tu veux (ChatGPT, Notes, WhatsApp).`); }
    catch (x) { const r = await partagerFichier(new TextEncoder().encode(texte), nomFichier(`Rebecca-Services-${quoi}-${auj}`, "text/plain").replace(/\.jpg$/, ".txt"), "text/plain"); setInfo(r === "annule" ? "" : "📄 Fichier texte prêt."); }
  };
  const garder = async (g) => {
    const octets = grillePdf(g, auj);
    if (octets.length > 700000) return setInfo("Grille trop lourde pour être gardée.");
    const d = normaliserSupport({ id: nouvelId(), nom: `Grille ${g.titre}`, activite: g.activite, niveau: "commercial", version: auj, type: "application/pdf", octets: octets.length, source: "grille", creeLeMs: Date.now() });
    try {
      await setDoc(doc(db, "supportsCommerciaux", "f_" + d.id), { donnees: enBase64(octets), majLe: serverTimestamp() });
      await enregistrerIndex([d, ...(index || [])]);
      setInfo(`✓ Version du ${fr(auj)} gardée dans Mes documents.`);
    } catch (x) { setInfo("Enregistrement impossible : vérifie la connexion."); }
    return undefined;
  };
  return (
    <div className="pp-bloc">
      <h3>📊 Exporter ma grille</h3>
      <p className="tb-note">Chaque grille est fabriquée à l'instant à partir des prix du site : tarifs du transport et de la livraison (avec tes réglages), prix des restaurants, formules des pros, et ton catalogue tel qu'il est publié (ajustement compris). Un prix privé n'y apparaît jamais. Aucun coût interne, aucune remise ami ou famille.</p>
      <button type="button" className="pp-bouton" onClick={() => copier(grilles.map((g) => grilleTexte(g, auj)).join("\n\n————————————\n\n"), "Catalogue complet")}>📋 Copier tous les catalogues en texte</button>
      {info && <p className="tb-note" role="status">{info}</p>}
      {grilles.map((g) => (
        <div key={g.id} style={{ borderTop: "1px solid rgba(0,0,0,.08)", padding: "8px 0" }}>
          <b>{g.titre}</b> <small>· {g.sections.reduce((n, s) => n + s.lignes.length, 0)} lignes</small>
          <div className="tb-actions">
            <button type="button" className="pp-bouton" onClick={() => exporter(g)}>📄 Exporter le PDF</button>
            <button type="button" className="bouton-secondaire" onClick={() => copier(grilleTexte(g, auj), g.titre)}>📋 Copier en texte</button>
            <button type="button" className="bouton-secondaire" onClick={() => garder(g)}>💾 Garder cette version</button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Mes documents ---------- */
function MesDocuments({ index, prospects, auj }) {
  const [form, setForm] = useState({ nom: "", activite: "general", niveau: "commercial", prospectId: "", version: auj, note: "" });
  const [fichier, setFichier] = useState(null);
  const [filtre, setFiltre] = useState({ activite: "", niveau: "", prospect: "" });
  const [info, setInfo] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const ajouter = async () => {
    const err = erreurFichier(fichier);
    if (err) return setInfo(err);
    setEnvoi(true);
    try {
      const octets = new Uint8Array(await fichier.arrayBuffer());
      const p = prospects.find((x) => x.id === form.prospectId);
      const d = normaliserSupport({ ...form, id: nouvelId(), nom: form.nom || fichier.name.replace(/\.[a-z0-9]+$/i, ""), prospectNom: p ? p.nom || p.contact : "", type: fichier.type, octets: octets.length, source: "fichier", creeLeMs: Date.now() });
      await setDoc(doc(db, "supportsCommerciaux", "f_" + d.id), { donnees: enBase64(octets), majLe: serverTimestamp() });
      await enregistrerIndex([d, ...(index || [])]);
      setInfo(`✓ « ${d.nom} » ajouté.`);
      setFichier(null);
      setForm({ ...form, nom: "", note: "" });
    } catch (x) { setInfo("Envoi impossible : vérifie la connexion (règles v43 publiées ?)."); }
    setEnvoi(false);
    return undefined;
  };
  const ouvrir = async (d) => {
    try {
      const s = await getDoc(doc(db, "supportsCommerciaux", "f_" + d.id));
      if (!s.exists()) return setInfo("Fichier introuvable.");
      const r = await partagerFichier(depuisBase64(s.data().donnees), nomFichier(`${d.nom}-${d.version}`, d.type), d.type);
      setInfo(r === "annule" ? "" : "📄 Fichier prêt.");
    } catch (x) { setInfo("Ouverture impossible : vérifie la connexion."); }
    return undefined;
  };
  const supprimer = async (d) => {
    if (!window.confirm || !window.confirm(`Supprimer « ${d.nom} » (version du ${fr(d.version)}) ?`)) return;
    try {
      await deleteDoc(doc(db, "supportsCommerciaux", "f_" + d.id));
      await enregistrerIndex((index || []).filter((x) => x.id !== d.id));
    } catch (x) { setInfo("Suppression impossible."); }
  };
  const changerNiveau = (d, niveau) => enregistrerIndex((index || []).map((x) => (x.id === d.id ? { ...x, niveau } : x))).catch(() => setInfo("Modification impossible."));
  const liste = filtrerSupports(index || [], filtre);
  return (
    <>
      <div className="pp-bloc">
        <h3>➕ Ajouter un document</h3>
        <p className="tb-note">PDF, JPG ou PNG de 700 Ko au plus (pour un gros dossier, ajoute ses pages en JPG). Rien n'est jamais publié sur le site : seule toi, connectée, peux les ouvrir.</p>
        <label className="champ"><span>Fichier</span><input type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFichier(e.target.files && e.target.files[0])} /></label>
        <label className="champ"><span>Nom</span><input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="ex. Dossier Nails Prestige" /></label>
        <label className="champ"><span>Activité</span><select value={form.activite} onChange={(e) => setForm({ ...form, activite: e.target.value })}>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
        <label className="champ"><span>Niveau</span><select value={form.niveau} onChange={(e) => setForm({ ...form, niveau: e.target.value })}>{NIVEAUX.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select></label>
        <label className="champ"><span>Pour un prospect (facultatif)</span><select value={form.prospectId} onChange={(e) => setForm({ ...form, prospectId: e.target.value })}><option value="">—</option>{prospects.map((p) => <option key={p.id} value={p.id}>{p.nom || p.contact}</option>)}</select></label>
        <label className="champ"><span>Version du</span><input type="date" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} /></label>
        <label className="champ"><span>Note</span><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        <button type="button" className="pp-bouton" disabled={envoi} onClick={ajouter}>{envoi ? "Envoi…" : "Ajouter"}</button>
        {info && <p className="tb-note" role="status">{info}</p>}
      </div>
      <div className="pp-bloc">
        <h3>📁 Mes documents ({(index || []).length})</h3>
        <div className="tb-actions">
          <select value={filtre.activite} onChange={(e) => setFiltre({ ...filtre, activite: e.target.value })}><option value="">Toutes les activités</option>{ACTIVITES_SUPPORTS.map((a) => <option key={a.v} value={a.v}>{a.l}</option>)}</select>
          <select value={filtre.niveau} onChange={(e) => setFiltre({ ...filtre, niveau: e.target.value })}><option value="">Tous les niveaux</option>{NIVEAUX.map((n) => <option key={n.v} value={n.v}>{n.l}</option>)}</select>
          <select value={filtre.prospect} onChange={(e) => setFiltre({ ...filtre, prospect: e.target.value })}><option value="">Tous les prospects</option>{prospects.map((p) => <option key={p.id} value={p.id}>{p.nom || p.contact}</option>)}</select>
        </div>
        {!liste.length && <p className="tb-note">Aucun document ici pour l'instant.</p>}
        {parActivite(liste).map(({ activite, docs }) => (
          <div key={activite.v}>
            <h4>{activite.l}</h4>
            {docs.map((d) => (
              <div key={d.id} style={{ borderTop: "1px solid rgba(0,0,0,.08)", padding: "6px 0" }}>
                <b>{d.type === "application/pdf" ? "📄" : "🖼️"} {d.nom}</b> <small>· version du {fr(d.version)} · {ko(d.octets)}{d.source === "grille" ? " · grille du site" : ""}{d.prospectNom ? ` · pour ${d.prospectNom}` : ""}{d.note ? ` · ${d.note}` : ""}</small>
                <div className="tb-actions" style={{ alignItems: "center" }}>
                  <button type="button" className="pp-bouton" onClick={() => ouvrir(d)}>Ouvrir / partager</button>
                  <select value={d.niveau} onChange={(e) => changerNiveau(d, e.target.value)} aria-label="Niveau">{NIVEAUX.map((n) => <option key={n.v} value={n.v}>{n.v === "confidentiel" ? "🔒 " : ""}{libelleNiveau(n.v)}</option>)}</select>
                  <button type="button" className="bouton-secondaire" onClick={() => supprimer(d)}>Supprimer</button>
                </div>
                {d.niveau === "confidentiel" && <small className="tb-note">🔒 Confidentiel : à ne pas envoyer à un client.</small>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

export default function SupportsCommerciaux() {
  const index = useIndex();
  const [prospects, setProspects] = useState([]);
  const [vue, setVue] = useState("grilles");
  const auj = aujourdhuiIsrael();
  useEffect(() => onSnapshot(collection(db, "prospects"), (s) => setProspects(lireProspects(s.docs.map((x) => ({ id: x.id, json: x.data().json })))), () => setProspects([])), []);
  return (
    <section>
      <div className="pp-bloc">
        <h2>🗂️ Mes supports commerciaux</h2>
        <p className="tb-note">Réservé à toi : ces documents ne sont jamais sur une adresse publique du site.</p>
        <div className="tb-actions">
          {[["grilles", "📊 Mes grilles"], ["documents", "📁 Mes documents"]].map(([v, l]) => (
            <button key={v} type="button" className={vue === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setVue(v)}>{l}</button>
          ))}
        </div>
      </div>
      {index === null ? <p className="tb-note">Chargement…</p> : vue === "grilles" ? <MesGrilles index={index} auj={auj} /> : <MesDocuments index={index} prospects={prospects} auj={auj} />}
    </section>
  );
}
