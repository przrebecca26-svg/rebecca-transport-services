import { useState } from "react";
import { etudierPrix, rentabiliteEconomique, estEilat, estimationEilat, tourneeSecteur } from "../pricing/etudePrix.js";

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
          {estEilat(e.km) ? <SimulationEilat km={e.km} minutes={e.minutes} onPrix={onPrixManuel} /> : e.km > 50 && <TourneeEco km={e.km} minutes={e.minutes} prix={(e.niveaux.find((x) => x.id === "economique") || {}).prix} />}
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

// 3 déc. 2026, 17 h 48 : rentabilité réelle de la formule Économique (pas de prestation vendue à perte)
function TourneeEco({ km, minutes, prix }) {
  const r = rentabiliteEconomique(km, minutes, prix);
  if (!r) return null;
  return (
    <details className="ep-plus" open>
      <summary>Économique à {prix} ₪ : est-ce rentable ?</summary>
      <p className="tdb-note">Ajouté à une course déjà payée dans ce secteur : rentable (seul le détour compte). Pour une tournée faite exprès vers ce secteur (aller + retour à vide) : rentable à partir de <b>{r.seuilMinimum ?? "—"} envois</b> (40 ₪/h), objectif atteint à partir de <b>{r.seuilObjectif ?? "—"} envois</b>.</p>
      <table className="ep-niveaux">
        <thead><tr><th>Tournée</th><th>Gain</th><th>₪/h</th></tr></thead>
        <tbody>{r.exemples.map((x) => <tr key={x.envois}><td>{x.envois} envois · coût {x.cout} ₪</td><td>{x.gain} ₪</td><td>{PASTILLE[x.couleur]} {x.parHeure}</td></tr>)}</tbody>
      </table>
      <p className="tdb-note">Ne confirme la tournée qu'à partir du seuil, ou propose l'Express ou le Standard.</p>
    </details>
  );
}

// EILAT (3 déc. 2026, 17 h 48) : simulation de rentabilité avant de fixer le devis définitif. Rien n'est publié.
function SimulationEilat({ km, minutes, onPrix }) {
  const [envois, setEnvois] = useState("");
  const [prixEnvoi, setPrixEnvoi] = useState("");
  const e = estimationEilat({ km, minutes, envois: Number(envois) || null });
  if (!e) return null;
  const P = e.params;
  const pe = Number(String(prixEnvoi).replace(",", ".")) || e.economique.parEnvoi;
  const base = { km, minutes, coutKm: P.coutKm, manutentionMinutes: P.manutentionMinutes, pauseMinutes: P.pauseMinutes, frais: P.fraisSupplementaires, prixParEnvoi: pe };
  const lignes = [4, 6, 8, 10, 12, 15].map((x) => tourneeSecteur({ ...base, envois: x }));
  return (
    <details className="ep-plus" open>
      <summary>🏜️ Eilat : simulation avant le devis définitif</summary>
      <p className="tdb-note">Paramètres dans Réglages › Tarifs › « Eilat » : {P.coutKm} ₪/km, heure {P.heureDediee} ₪ (minimum {P.heureMinimum} ₪), pause {P.pauseMinutes} min, frais {P.fraisSupplementaires} ₪, {P.envoisTournee} envois par tournée.</p>
      <p className="ep-ligne">Dédiée : {e.dediee.kmTotal} km · {e.dediee.minTotal} min · coût {e.dediee.cout} ₪ · minimum rentable <b>{e.dediee.minimum} ₪</b> · estimation <button type="button" className="ep-prendre" onClick={() => onPrix(String(e.dediee.prix))}>{e.dediee.prix} ₪</button> (fourchette client {e.dediee.prix}–{e.dediee.prixMax} ₪)</p>
      <div className="ep-grille">
        <label className="ep-champ"><span>Envois dans la tournée</span><input inputMode="numeric" value={envois} onChange={(x) => setEnvois(x.target.value)} placeholder={String(P.envoisTournee)} /></label>
        <label className="ep-champ"><span>Prix par envoi</span><input inputMode="decimal" value={prixEnvoi} onChange={(x) => setPrixEnvoi(x.target.value)} placeholder={String(e.economique.parEnvoi)} /></label>
      </div>
      <p className="ep-ligne">Économique : estimation <button type="button" className="ep-prendre" onClick={() => onPrix(String(pe))}>{pe} ₪</button> par envoi · tournée {e.economique.coutTournee} ₪ de frais · rentable à partir de <b>{e.economique.seuilMinimum ?? "—"} envois</b> au prix calculé.</p>
      <table className="ep-niveaux">
        <thead><tr><th>Envois à {pe} ₪</th><th>Gain</th><th>₪/h</th></tr></thead>
        <tbody>{lignes.map((x) => <tr key={x.envois}><td>{x.envois} · recette {x.recette} ₪</td><td>{x.gain} ₪</td><td>{PASTILLE[x.couleur]} {x.parHeure}</td></tr>)}</tbody>
      </table>
      <p className="tdb-note">Ne confirme une tournée Eilat qu'au vert ou au jaune. Le prix retenu s'enregistre dans la demande (« Enregistrer le prix ») : c'est le devis définitif.</p>
    </details>
  );
}
