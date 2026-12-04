import { useEffect, useState } from "react";
import { calculerParcours, cleParcours } from "../parcours.js";
import { horaires } from "../pricing/itineraire.js";

// PLANNING (4 déc. 2026, Rebecca : « ça ne me met pas à quelle heure je dois partir de chez moi ») :
// pour une course à plusieurs adresses (ou hors Netanya), l'heure de départ de chez toi et l'ordre de passage.
// L'heure de la course = la 1re prise en charge (comme dans le Devis rapide).
const court = (l) => String(l || "").split(",").slice(0, 2).join(",").trim();
export default function ParcoursCourse({ d }) {
  const v = { ...(d.details || {}), date: d.date, heure: d.heure };
  const service = d.service;
  const cle = (service === "transport" || service === "aeroport") && !d.estRetour ? cleParcours(service, v) : "";
  const [h, setH] = useState(null);
  useEffect(() => {
    if (!cle) return undefined;
    const ctrl = new AbortController();
    calculerParcours(service, v, ctrl.signal)
      .then((r) => setH(r && Array.isArray(r.troncons) ? horaires(r.troncons, { heureDebut: d.heure }) : null))
      .catch(() => setH(null));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, d.heure]);
  if (!h) return null;
  return (
    <div className="tdb-bloc" style={{ margin: "8px 0" }}>
      <p style={{ margin: "0 0 4px" }}><b>🧭 Itinéraire</b> · départ de chez toi à <b>{h.depart.replace(":", " h ")}</b></p>
      <ol style={{ paddingLeft: 18, margin: 0 }}>
        {h.passages.map((p, i) => <li key={i}><b>{p.heure.replace(":", " h ")}</b> · {p.role === "maison" ? "Départ de chez toi" : court(p.label)}{p.nom ? ` (${p.nom})` : ""}</li>)}
      </ol>
      <p className="tb-note">Temps de route sans bouchons + 5 min à chaque adresse.</p>
    </div>
  );
}
