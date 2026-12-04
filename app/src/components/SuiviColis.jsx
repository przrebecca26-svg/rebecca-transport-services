import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase.js";
import { ETAPES_SUIVI } from "../pricing/tourneesGroupees.js";

// Page du client : #/colis/CODE — où en est son colis dans la tournée groupée (4 déc. 2026, suggestion 4).
// Sans compte : le lien secret suffit. Seuls le prénom, le secteur, la date et l'étape sont visibles.
export default function SuiviColis({ code, onAccueil }) {
  const [f, setF] = useState(undefined);
  useEffect(() => onSnapshot(doc(db, "suiviColis", code), (s) => setF(s.exists() ? s.data() : null), () => setF(null)), [code]);
  const date = f && f.date ? new Date(`${f.date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "";
  return (
    <section className="carte-service" style={{ margin: 16 }}>
      <h2>📦 Suivi de votre colis</h2>
      {f === undefined && <p>Chargement…</p>}
      {f === null && <p>Ce suivi n'est plus disponible (colis livré depuis un moment, ou lien incomplet). Pour toute question, écrivez à Rebecca sur WhatsApp.</p>}
      {f && (
        <>
          <p>{f.prenom ? `Bonjour ${f.prenom}, ` : ""}votre envoi voyage dans une tournée groupée vers <b>{f.secteur}</b>{date ? <>, prévue le <b>{date}</b></> : ""}.</p>
          <ol style={{ listStyle: "none", padding: 0, margin: "12px 0" }}>
            {ETAPES_SUIVI.map((e, i) => (
              <li key={e} style={{ display: "flex", gap: 10, alignItems: "center", padding: "6px 0", opacity: i <= f.etape ? 1 : 0.45, fontWeight: i === f.etape ? 700 : 400 }}>
                <span aria-hidden="true">{i < f.etape ? "✅" : i === f.etape ? "🟢" : "⚪"}</span>{e}
              </li>
            ))}
          </ol>
          {f.texte && <p>{f.texte}</p>}
          <p className="tb-note">La page se met à jour toute seule.</p>
        </>
      )}
      <p><button type="button" className="bouton-secondaire" onClick={onAccueil}>Accueil Rebecca Services</button></p>
    </section>
  );
}
