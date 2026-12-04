import { useState } from "react";
import { horaires } from "../pricing/itineraire.js";

// ORDRE DE PASSAGE ET HORAIRES (4 déc. 2026) — affiché sous le devis quand le trajet a plusieurs adresses.
// Site : horaires indicatifs depuis l'heure choisie. Devis rapide (admin) : départ de chez toi, et calcul à l'envers
// depuis l'heure d'arrivée voulue (ex. 19:00 à l'aéroport), avec « Utiliser cette heure ».
const court = (l) => String(l || "").split(",").slice(0, 2).join(",").trim();
export default function ParcoursHoraires({ trajet, v, admin = false, onHeure = null }) {
  const [arrivee, setArrivee] = useState(() => {
    if (v && v.heureVol && /^\d{2}:\d{2}$/.test(v.heureVol) && v.direction !== "depuis") {
      const m = Number(v.heureVol.slice(0, 2)) * 60 + Number(v.heureVol.slice(3, 5)) - (v.volInterieur ? 60 : 120);
      const x = ((m % 1440) + 1440) % 1440;
      return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
    }
    return "";
  });
  if (!trajet || !Array.isArray(trajet.troncons) || !trajet.troncons.length) return null;
  const avant = horaires(trajet.troncons, { heureDebut: v.heure });
  const arriere = admin && arrivee ? horaires(trajet.troncons, { heureArrivee: arrivee }) : null;
  const liste = (h) => (
    <ol style={{ paddingLeft: 18, margin: "6px 0" }}>
      {h.passages.filter((p) => admin || p.role !== "maison").map((p, i) => (
        <li key={i}><b>{p.heure.replace(":", " h ")}</b> · {p.role === "maison" ? p.label : court(p.label)}{p.nom ? ` (${p.nom})` : ""}</li>
      ))}
    </ol>
  );
  return (
    <section className={admin ? "tdb-bloc" : "carte-service"} style={admin ? {} : { marginTop: 12 }}>
      <h3 style={{ marginTop: 0 }}>🧭 {admin ? "Itinéraire et horaires" : "Votre trajet"}</h3>
      {avant ? liste(avant) : <p className="tdb-note">Choisis l'heure pour voir les horaires.</p>}
      <p className="tdb-note">{admin ? "Ordre calculé au plus court, depuis chez toi. Temps de route sans bouchons + 5 min à chaque adresse." : "Ordre de passage et horaires indicatifs, confirmés par Rebecca."}</p>
      {admin && (
        <>
          <label className="champ"><span>Être arrivée à destination à</span><input type="time" value={arrivee} onChange={(e) => setArrivee(e.target.value)} /></label>
          {arriere && (
            <>
              {liste(arriere)}
              {onHeure && arriere.premierePrise !== v.heure && <button type="button" className="tb-bouton" onClick={() => onHeure(arriere.premierePrise)}>Prendre la 1re personne à {arriere.premierePrise.replace(":", " h ")}</button>}
            </>
          )}
        </>
      )}
    </section>
  );
}
