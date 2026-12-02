import { useState } from "react";
import { etudierPrix } from "../pricing/etudePrix.js";

// ÉTUDE DE PRIX (Devis rapide, admin seulement - 2 déc. 2026). Jamais montrée aux clientes.
// Coût réel, minimum rentable, trois niveaux à comparer, ₪/h, alerte, et prix manuel recalculé.
const PASTILLE = { vert: "🟢", jaune: "🟡", orange: "🟠", rouge: "🔴", gris: "⚪" };

export default function EtudePrix({ service, trajet, prixCalcule, allerRetour, prixManuel, onPrixManuel, longueDistance }) {
  const [ouvert, setOuvert] = useState(!!longueDistance);
  const [kmA, setKmA] = useState("");
  const [minA, setMinA] = useState("");
  const [kmR, setKmR] = useState("");
  const [minR, setMinR] = useState("");
  if (!trajet || !(trajet.km > 0)) return null;
  const e = etudierPrix({ service, km: trajet.km, minutes: trajet.minutes, kmApproche: kmA, minApproche: minA, kmRetour: kmR === "" ? null : kmR, minRetour: minR === "" ? null : minR, prixCalcule, prixManuel: Number(String(prixManuel || "").replace(",", ".")) || null, allerRetour });
  if (!e) return null;
  const champ = (val, set, label) => <label className="ep-champ"><span>{label}</span><input inputMode="decimal" value={val} onChange={(x) => set(x.target.value)} placeholder="auto" /></label>;
  return (
    <section className="tdb-bloc ep">
      <button type="button" className="ep-tete" onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert}>
        <h2>📊 Étude de prix (interne)</h2>
        <span>{ouvert ? "▲" : "▼"}</span>
      </button>
      {ouvert && (
        <>
          <p className="tdb-note">Visible par toi seulement. Rien n'est publié : ce sont des propositions à comparer.</p>
          <div className="ep-chiffres">
            <div><small>Course</small><b>{e.km} km · {e.minutes} min</b></div>
            <div><small>Total roulé (approche, retour à vide)</small><b>{e.kmTotal} km · {e.minTotal} min</b></div>
            <div><small>Coût réel (1,30 ₪/km)</small><b>{e.cout} ₪</b></div>
            <div><small>Minimum rentable (40 ₪/h)</small><b>{e.minimumRentable} ₪</b></div>
          </div>
          {e.calcule && <p className="ep-ligne">{PASTILLE[e.calcule.couleur]} Prix calculé : <b>{e.calcule.prix} ₪</b> · gain {e.calcule.gain} ₪ · <b>{e.calcule.parHeure} ₪/h</b></p>}
          <table className="ep-niveaux">
            <thead><tr><th>Formule</th><th>Prix</th><th>₪/h</th></tr></thead>
            <tbody>
              {e.niveaux.map((x) => (
                <tr key={x.id}>
                  <td><b>{x.nom}</b><small>{x.delai}{x.note ? ` · ${x.note}` : ""}</small></td>
                  <td><button type="button" className="ep-prendre" onClick={() => onPrixManuel(String(x.prix))} title="Prendre ce prix">{x.prix} ₪</button></td>
                  <td>{x.parHeure != null ? `${PASTILLE[x.couleur]} ${x.parHeure}` : `${x.parHeureMarginal} (ajout à une tournée)`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <label className="ep-champ ep-manuel"><span>Mon prix (modifiable, recalculé)</span><input inputMode="decimal" value={prixManuel} onChange={(x) => onPrixManuel(x.target.value)} placeholder="Prix en ₪" /></label>
          {e.manuel && <p className="ep-ligne">{PASTILLE[e.manuel.couleur]} Avec {e.manuel.prix} ₪ : gain {e.manuel.gain} ₪ · <b>{e.manuel.parHeure} ₪/h</b></p>}
          {e.alertes.map((a) => <p key={a} className="tdb-note dr-alerte-min" role="alert">⚠️ {a}</p>)}
          <details className="ep-plus">
            <summary>Départ hors Netanya, retour à vide différent</summary>
            <div className="ep-grille">
              {champ(kmA, setKmA, "Approche km")}{champ(minA, setMinA, "Approche min")}
              {champ(kmR, setKmR, "Retour à vide km")}{champ(minR, setMinR, "Retour min")}
            </div>
            <p className="tdb-note">Par défaut : départ de Netanya, et retour à vide = même trajet que l'aller.</p>
          </details>
        </>
      )}
    </section>
  );
}
