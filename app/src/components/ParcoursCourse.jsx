import { useEffect, useState } from "react";
import { calculerParcours, cleParcours } from "../parcours.js";
import { horaires, indexAncre } from "../pricing/itineraire.js";
import { volInterieur, dureeFr } from "../pricing/planVol.js";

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
      .then((r) => setH(r && Array.isArray(r.troncons) ? horaires(r.troncons, { heureDebut: d.heure, ancre: indexAncre(r.troncons, v) }) : null))
      .catch(() => setH(null));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, d.heure]);
  if (!h) return null;
  // 5 déc. 2026 (Rebecca : « j'ai l'heure du vol ») : arrivée à l'aéroport comparée au vol (1 h intérieur, 3 h sinon)
  const enM = (x) => (/^\d{2}:\d{2}$/.test(x || "") ? Number(x.slice(0, 2)) * 60 + Number(x.slice(3)) : null);
  const vol = service === "aeroport" && v.direction !== "depuis" ? enM(v.heureVol) : null;
  const arr = enM(h.arrivee);
  const avanceConseil = volInterieur(v) ? 60 : 180;
  const avance = vol != null && arr != null ? (vol - arr + 1440) % 1440 : null;
  return (
    <div className="tdb-bloc" style={{ margin: "8px 0" }}>
      <p style={{ margin: "0 0 4px" }}><b>🧭 Itinéraire</b> · départ de chez toi à <b>{h.depart.replace(":", " h ")}</b></p>
      <ol style={{ paddingLeft: 18, margin: 0 }}>
        {h.passages.map((p, i) => <li key={i}><b>{p.heure.replace(":", " h ")}</b> · {p.role === "maison" ? "Départ de chez toi" : court(p.label)}{p.nom ? ` (${p.nom})` : ""}</li>)}
      </ol>
      {avance != null && (
        <p className={avance < avanceConseil ? "fm-erreur" : "tb-note"} style={{ margin: "6px 0 0" }}>
          🛫 Vol à {v.heureVol.replace(":", " h ")} · arrivée à l'aéroport vers {h.arrivee.replace(":", " h ")}, soit {dureeFr(avance)} avant (conseillé : {dureeFr(avanceConseil)}){avance < avanceConseil ? " ⚠️ trop juste" : " ✅"}
        </p>
      )}
      <p className="tb-note">Temps de route sans bouchons + 5 min à chaque adresse. L'heure de la course est celle de {v.heurePour && v[v.heurePour] ? court(v[v.heurePour].label) : "la 1re personne sur la route"}.</p>
    </div>
  );
}
