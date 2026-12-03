import { useEffect, useState } from "react";
import { addDoc, collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase.js";
import { IMPUTATIONS, STATUTS_INCIDENT, TYPES_INCIDENT, normaliserIncident, prejudiceIncident, validerRetenue } from "../pricing/coursiers.js";

// INCIDENTS DES COURSIERS PARTENAIRES (décisions de Rebecca, 3 déc. 2026, 19 h 03)
// Annulation après acceptation, colis perdu, abîmé, mauvaise adresse, réclamation : justificatifs, preuves, préjudice,
// historique. Aucune retenue automatique : Rebecca valide, après vérification de la conformité juridique.
// Données : admin/coursiersIncidents (Rebecca seule). Une retenue validée devient un règlement « retenue » du coursier.
const REF = () => doc(db, "admin", "coursiersIncidents");
const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
const lire = (s) => { try { return (JSON.parse((s.exists() && s.data().json) || "[]") || []).map(normaliserIncident); } catch { return []; } };
async function modifier(id, f) {
  return runTransaction(db, async (t) => {
    const s = await t.get(REF());
    const l = lire(s);
    const i = l.findIndex((x) => x.id === id);
    const suite = i < 0 ? [...l, normaliserIncident(f(null))] : l.map((x, k) => (k === i ? normaliserIncident(f(x)) : x));
    t.set(REF(), { json: JSON.stringify(suite.slice(-500)), majLe: serverTimestamp() });
  });
}

function Fiche({ inc, coursiers, onFermer, setInfo }) {
  const [f, setF] = useState(inc);
  const [retenue, setRetenue] = useState("");
  const set = (k, v) => setF({ ...f, [k]: v });
  const sauver = async (x = f, texte = "Incident mis à jour") => {
    try {
      await modifier(x.id, () => ({ ...x, historique: [...x.historique, { date: aujourdhui(), texte }] }));
      setInfo("Incident enregistré ✓");
      onFermer();
    } catch { setInfo("Enregistrement impossible."); }
  };
  const valider = async () => {
    const r = validerRetenue(f, retenue, aujourdhui());
    if (r.erreur) return setInfo(r.erreur);
    try {
      await addDoc(collection(db, "reglementsCoursiers"), { ...r.reglement, creeLe: serverTimestamp() });
      await modifier(f.id, () => r.incident);
      setInfo(`Retenue de ${r.reglement.montant} ₪ validée ✓ (visible dans le relevé du coursier).`);
      onFermer();
    } catch { setInfo("Enregistrement impossible."); }
    return undefined;
  };
  const champ = (l, k, opts = {}) => <label className="pm-champ">{l}{opts.multi ? <textarea rows={3} value={f[k]} onChange={(e) => set(k, e.target.value)} /> : <input inputMode={opts.n ? "decimal" : undefined} type={opts.date ? "date" : "text"} value={f[k]} onChange={(e) => set(k, e.target.value)} />}</label>;
  const sel = (l, k, liste) => <label className="pm-champ">{l}<select value={f[k]} onChange={(e) => set(k, e.target.value)}>{liste.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></label>;
  return (
    <div className="tb-bloc">
      <label className="pm-champ">Coursier<select value={f.coursier} onChange={(e) => setF({ ...f, coursier: e.target.value, nomCoursier: (coursiers.find((k) => k.id === e.target.value) || {}).prenom || "" })}><option value="">Choisir…</option>{coursiers.map((k) => <option key={k.id} value={k.id}>{k.prenom} {k.nom || ""}</option>)}</select></label>
      {champ("Date", "date", { date: true })}
      {sel("Type", "type", TYPES_INCIDENT)}
      {sel("Responsabilité", "imputation", IMPUTATIONS)}
      {sel("Statut", "statut", STATUTS_INCIDENT.filter((s) => s.v !== "retenue_validee" || f.statut === "retenue_validee"))}
      {champ("Mission (n°)", "mission")}
      {champ("Ce qui s'est passé", "description", { multi: true })}
      {champ("Preuves (photo de livraison, messages, échanges)", "preuves", { multi: true })}
      {champ("Montant de la course (₪)", "montantCourse", { n: true })}
      {champ("Valeur du colis (₪)", "valeurColis", { n: true })}
      {champ("Justificatif de la valeur (facture, ticket…)", "justificatifValeur")}
      {champ("Commande remboursée au client (₪)", "commandeRemboursee", { n: true })}
      <label className="rg-case"><input type="checkbox" checked={f.verificationJuridique} onChange={(e) => set("verificationJuridique", e.target.checked)} /><span>Conformité juridique vérifiée pour cette retenue</span></label>
      <p className="tb-note">Préjudice réclamable : {prejudiceIncident(f)} ₪ (seulement si la responsabilité du coursier est établie ; valeur du colis comptée avec un justificatif).</p>
      <div className="tb-actions" style={{ flexWrap: "wrap" }}>
        <button className="tb-bouton" disabled={!f.coursier || !f.date} onClick={() => sauver()}>Enregistrer</button>
        {f.statut !== "retenue_validee" && <><input inputMode="decimal" placeholder="Retenue (₪)" value={retenue} onChange={(e) => setRetenue(e.target.value)} style={{ maxWidth: 120 }} /><button className="tb-bouton tb-danger" onClick={valider}>Valider la retenue</button></>}
        <button className="tb-bouton tb-clair" onClick={onFermer}>Fermer</button>
      </div>
      {f.historique.length > 0 && <ul className="tb-note">{f.historique.slice().reverse().map((h, i) => <li key={i}>{h.date.split("-").reverse().join("/")} · {h.texte}</li>)}</ul>}
    </div>
  );
}

export default function IncidentsCoursiers({ coursiers = [], setInfo }) {
  const [liste, setListe] = useState(null);
  const [ouvert, setOuvert] = useState(null);
  useEffect(() => onSnapshot(REF(), (s) => setListe(lire(s)), () => setListe([])), []);
  if (!liste) return null;
  const ouverts = liste.filter((x) => ["ouvert", "en_verification"].includes(x.statut));
  return (
    <div className="tb-bloc">
      <h3>⚠️ Incidents et réclamations ({ouverts.length} en cours)</h3>
      <p className="tb-note">Aucune retenue n'est jamais appliquée toute seule : responsabilité établie, conformité juridique vérifiée et ta validation.</p>
      {ouvert ? <Fiche inc={ouvert} coursiers={coursiers} setInfo={setInfo} onFermer={() => setOuvert(null)} /> : (
        <>
          <button className="tb-bouton" onClick={() => setOuvert(normaliserIncident({ id: `i${Date.now().toString(36)}`, date: aujourdhui() }))}>+ Nouvel incident</button>
          {liste.slice().reverse().map((x) => (
            <button key={x.id} className="tb-carte" style={{ width: "100%", marginTop: 6 }} onClick={() => setOuvert(x)}>
              <span className="tb-ligne"><strong>{x.nomCoursier || "Coursier"} · {(TYPES_INCIDENT.find((t) => t.v === x.type) || {}).l}</strong><span className="tb-badge tb-attente">{(STATUTS_INCIDENT.find((t) => t.v === x.statut) || {}).l}</span></span>
              <span className="tb-quand">{x.date.split("-").reverse().join("/")} · {(IMPUTATIONS.find((t) => t.v === x.imputation) || {}).l}{x.retenueValidee ? ` · retenue ${x.retenueValidee} ₪` : ""}</span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
