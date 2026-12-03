// RÉCUPÉRER LES INFORMATIONS D'UNE FICHE PRO (incident Mode & Tendances 26, 3 déc. 2026)
// Compare la fiche de l'annuaire avec sa vitrine, les copies de sécurité quotidiennes et les sauvegardes du dimanche.
// Ne remplit QUE les champs vides cochés par Rebecca : rien n'est jamais écrasé ni supprimé.
import { useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase.js";
import { CHAMPS_FICHE, champsDepuisVitrine, completerSansEcraser, differences, dossierDansCopie, dossierDansSauvegarde, propositions } from "../pricing/recuperationPro.js";

const court = (v) => { const t = String(v ?? "").replace(/\s+/g, " ").trim(); return t.length > 90 ? `${t.slice(0, t.lastIndexOf(" ", 90) > 50 ? t.lastIndexOf(" ", 90) : 90)}…` : t; };

export default function RecuperationDossier({ d, pages, sauver }) {
  const [sources, setSources] = useState(null);
  const [choix, setChoix] = useState({});
  const [info, setInfo] = useState("");
  const page = (pages || []).find((p) => p.proId === d.id) || (pages || []).find((p) => d.siteDigital && d.siteDigital.endsWith(`/p/${p.adresse}`));
  const chercher = async () => {
    setInfo("Recherche dans la vitrine, les copies et les sauvegardes…");
    const l = [];
    if (page) l.push({ id: "vitrine", nom: `Sa vitrine (/p/${page.adresse})`, donnees: champsDepuisVitrine(page) });
    try {
      const copies = await getDocs(collection(db, "admin"));
      copies.docs.filter((x) => /^prosDossiers(_copie_|Precedent)/.test(x.id)).sort((a, b) => b.id.localeCompare(a.id)).forEach((x) => {
        const v = dossierDansCopie(x.data().json, d.id);
        if (v) l.push({ id: x.id, nom: x.id === "prosDossiersPrecedent" ? "Version précédente" : `Copie du ${x.id.slice(-10).split("-").reverse().join("/")}`, donnees: v });
      });
    } catch (x) { /* copies indisponibles */ }
    try {
      const premieres = await getDocs(query(collection(db, "sauvegardes"), where("partie", "==", 0)));
      for (const date of premieres.docs.map((x) => x.data().date).sort().reverse().slice(0, 4)) {
        const s = await getDocs(query(collection(db, "sauvegardes"), where("date", "==", date)));
        const json = s.docs.map((x) => x.data()).sort((a, b) => a.partie - b.partie).map((x) => x.json).join("");
        const v = dossierDansSauvegarde(json, d.id);
        if (v) l.push({ id: `sauv_${date}`, nom: `Sauvegarde du dimanche ${date.split("-").reverse().join("/")}`, donnees: v });
      }
    } catch (x) { /* sauvegardes indisponibles */ }
    setSources(l);
    setInfo(l.length ? "" : "Aucune autre source trouvée pour cette fiche.");
  };
  const appliquer = async (src) => {
    const coches = Object.keys(choix).filter((k) => choix[k] === src.id);
    if (!coches.length) { setInfo("Coche au moins un champ."); return; }
    const r = completerSansEcraser(d, src.donnees, coches);
    if (!r.faits.length) { setInfo("Rien à compléter : ces champs sont déjà remplis."); return; }
    await sauver({ ...r.dossier, journal: [{ leMs: Date.now(), texte: `Récupération (${src.nom}) : ${r.faits.map((k) => (CHAMPS_FICHE.find((c) => c.v === k) || {}).l).join(", ")}` }, ...(d.journal || [])] }, `✓ ${r.faits.length} champ(s) récupéré(s)`);
    setChoix({});
    setInfo(`✓ ${r.faits.length} champ(s) récupéré(s), rien d'autre n'a changé.`);
  };
  return (
    <details className="tb-bloc">
      <summary><b>🛟 Récupérer des informations (vitrine, copies, sauvegardes)</b></summary>
      <p className="tb-note">Compare cette fiche avec sa vitrine et les sauvegardes. Seuls les champs <b>vides</b> que tu coches sont complétés : rien n'est écrasé ni supprimé. Chaque récupération est notée dans le journal.</p>
      <button type="button" className="bouton-secondaire" onClick={chercher}>Rechercher les informations disponibles</button>
      {info && <p className="tb-note" role="status">{info}</p>}
      {(sources || []).map((src) => {
        const props = propositions(d, src.donnees);
        const diff = src.id === "vitrine" ? [] : differences(d, src.donnees).filter((x) => String(x.actuel).trim() && String(x.ancien).trim());
        return (
          <div key={src.id} className="tb-bloc" style={{ marginTop: 8 }}>
            <b>{src.nom}</b>
            {props.length === 0 && <p className="tb-note">Rien de plus que la fiche actuelle pour les champs vides.</p>}
            {props.map((c) => (
              <label key={c.v} className="champ" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <input type="checkbox" checked={choix[c.v] === src.id} onChange={(e) => setChoix({ ...choix, [c.v]: e.target.checked ? src.id : undefined })} />
                <span><b>{c.l}</b> : {court(c.valeur)}</span>
              </label>
            ))}
            {props.length > 0 && <button type="button" className="pp-bouton" onClick={() => appliquer(src)}>Compléter les champs cochés</button>}
            {diff.length > 0 && <details><summary className="tb-note">{diff.length} champ(s) différent(s) mais déjà remplis (non modifiés)</summary>{diff.map((x) => <p key={x.v} className="tb-note"><b>{x.l}</b> — aujourd'hui : {court(x.actuel)} · avant : {court(x.ancien)}</p>)}</details>}
          </div>
        );
      })}
    </details>
  );
}
