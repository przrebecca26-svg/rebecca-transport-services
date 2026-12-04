import { useEffect, useState } from "react";
import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import SignatureDoigt from "./SignatureDoigt.jsx";
import { signatureValide } from "../pricing/contratResto.js";
import { contratPdfDepuisSections } from "../pricing/contratPro.js";
import { partagerPdf } from "../pricing/pdfSimple.js";

// SIGNATURE DU CONTRAT DIGITAL PAR LE PRO (4 déc. 2026, Rebecca 13 h 53) : #/signer/CODE
// Le contrat est déjà rempli (montants, dates, mensualités) : le client lit, écrit son nom, signe au doigt, valide.
// Règles Firebase v47 : lecture par le lien secret ; une seule signature possible, rien d'autre n'est modifiable.
const lireSections = (s) => { try { const x = JSON.parse(s || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
export const lireLienSignature = (hash) => ((hash || "").match(/^#\/signer\/([A-Za-z0-9]{20,40})$/) || [])[1] || "";

export default function SignerContratPro({ code, onAccueil }) {
  const [c, setC] = useState(undefined);
  const [nom, setNom] = useState("");
  const [signature, setSignature] = useState("");
  const [lu, setLu] = useState(false);
  const [info, setInfo] = useState("");
  const [enCours, setEnCours] = useState(false);
  useEffect(() => onSnapshot(doc(db, "contratsProsSignes", code), (s) => setC(s.exists() ? s.data() : null), () => setC(null)), [code]);
  const sections = c ? lireSections(c.sections) : [];
  const signer = async () => {
    if (nom.trim().length < 2) return setInfo("Écris ton prénom et ton nom.");
    if (!signatureValide(signature)) return setInfo("Signe avec le doigt dans le cadre.");
    if (!lu) return setInfo("Coche « J'ai lu et j'accepte ce contrat ».");
    setEnCours(true);
    setInfo("");
    try {
      await updateDoc(doc(db, "contratsProsSignes", code), { statut: "signe", signataire: nom.trim().slice(0, 60), signature, signeLe: serverTimestamp() });
      fetch("/.netlify/functions/contrat-pro", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => {});
    } catch {
      setInfo("La signature n'a pas pu être enregistrée. Vérifie ta connexion et réessaie.");
    }
    setEnCours(false);
  };
  const pdf = () => {
    const signeLe = c.signeLe && c.signeLe.toDate ? c.signeLe.toDate().toISOString() : "";
    partagerPdf(contratPdfDepuisSections({ ...c, sections, signeLe }), `Contrat-${c.numero || "Rebecca-Services"}.pdf`, "Contrat Rebecca Services").catch(() => {});
  };
  return (
    <section className="carte-service" style={{ margin: 16 }} data-notrad>
      <h2>✍️ Contrat Rebecca Services</h2>
      {c === undefined && <p>Chargement…</p>}
      {c === null && <p>Ce contrat est introuvable (lien incomplet ou contrat retiré). Écris à Rebecca sur WhatsApp.</p>}
      {c && (
        <>
          <p className="tb-note">Contrat n° {c.numero}{c.nomCommercial ? ` · ${c.nomCommercial}` : ""}{c.formule ? ` · formule ${c.formule}` : ""}</p>
          {sections.map((s, i) => (
            <div key={i} style={{ margin: "12px 0" }}>
              <h3 style={{ fontSize: "1.02rem", margin: "0 0 4px" }}>{s.titre}</h3>
              {(s.lignes || []).map((l, j) => <p key={j} style={{ margin: "3px 0" }}>{l}</p>)}
            </div>
          ))}
          {c.statut === "signe" ? (
            <div className="pp-bloc" style={{ marginTop: 16 }}>
              <p>✅ Contrat signé{c.signataire ? ` par ${c.signataire}` : ""}. Merci ! Rebecca a reçu ta signature.</p>
              <button type="button" className="bouton" onClick={pdf}>📄 Télécharger mon contrat signé</button>
            </div>
          ) : c.statut === "annule" ? (
            <p>Ce contrat a été remplacé. Rebecca t'a envoyé (ou va t'envoyer) le nouveau lien.</p>
          ) : (
            <div className="pp-bloc" style={{ marginTop: 16 }}>
              <label className="champ"><span>Ton prénom et ton nom</span><input value={nom} maxLength={60} autoComplete="name" onChange={(e) => setNom(e.target.value)} /></label>
              <p style={{ margin: "10px 0 4px" }}>Ta signature (avec le doigt) :</p>
              <SignatureDoigt valeur={signature} onChange={setSignature} />
              <label className="case" style={{ marginTop: 10 }}><input type="checkbox" checked={lu} onChange={() => setLu(!lu)} /><span>J'ai lu et j'accepte ce contrat</span></label>
              <button type="button" className="bouton" disabled={enCours} onClick={signer}>{enCours ? "Envoi…" : "✍️ Signer le contrat"}</button>
              {info && <p className="erreur" role="alert">{info}</p>}
            </div>
          )}
          <p><button type="button" className="lien" onClick={onAccueil}>Retour au site</button></p>
        </>
      )}
    </section>
  );
}
