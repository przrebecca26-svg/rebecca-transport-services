// RUBRIQUE « TOURNÉES GROUPÉES » (4 déc. 2026, point 14) — Rebecca seule
// Regrouper les colis de plusieurs clients vers un même secteur, voir la rentabilité de la tournée entière,
// la valider À LA MAIN (jamais de départ automatique), suivre chaque colis, faire le bilan.
// Données : admin/tourneesGroupees { json } (écriture sûre en transaction) + champ tourneeGroupee sur chaque demande.
import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot, runTransaction, serverTimestamp, updateDoc, deleteField, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { refDemandes } from "../accesDemandes.js";
import { lienWazePoint, lienWhatsApp } from "../pricing/navigation.js";
import {
  ETATS_COLIS, STATUTS_TOURNEE, ajouterColis, bilanTournee, candidats, changerEtatColis, changerStatut, grouperParSecteur, idTournee,
  infoClient, libelleEtatColis, libelleStatutTournee, lireTournees, messageClient, normaliserTournee, nouvelleTournee, planTournee,
  prixColis, retirerColis, secteurDe, validerTournee, codeSuivi, ficheSuiviPublique, lienSuiviColis,
} from "../pricing/tourneesGroupees.js";

const REF = () => doc(db, "admin", "tourneesGroupees");
const jourIsrael = (decalage = 0) => new Date(Date.now() + decalage * 86400000).toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
const dateFr = (d) => (d ? d.split("-").reverse().join("/") : "date à choisir");
const COULEURS = { vert: "#239B68", jaune: "#D9A400", orange: "#E07B39", rouge: "#D85A68", gris: "#8a8a8a" };

// Modification sûre : calculée sur la version du serveur (deux téléphones ouverts en même temps)
async function modifier(id, changer) {
  return runTransaction(db, async (tx) => {
    const s = await tx.get(REF());
    const liste = lireTournees(s.exists() ? s.data().json : "[]");
    const i = liste.findIndex((t) => t.id === id);
    const avant = i >= 0 ? liste[i] : null;
    const res = changer(avant);
    if (res.erreur || res.aConfirmer) return res;
    const apres = normaliserTournee(res.tournee);
    const nouvelle = i >= 0 ? liste.map((t) => (t.id === id ? apres : t)) : [apres, ...liste];
    tx.set(REF(), { json: JSON.stringify(nouvelle), majLe: serverTimestamp() });
    return { tournee: apres, avant };
  });
}
// Suivi visible par le client sur sa demande
// (sur la demande, et sur la copie « suivi » que lit le client dans Mon compte, si la demande a un compte)
async function synchroniserClients(t, avant, demandes = []) {
  const parId = new Map(demandes.map((d) => [d.id, d]));
  const ids = new Set([...(t ? t.colis.map((c) => c.demandeId) : []), ...(avant ? avant.colis.map((c) => c.demandeId) : [])]);
  for (const id of ids) {
    const info = t ? infoClient(t, id) : null;
    const d = parId.get(id) || {};
    // 4 déc. 2026 (suggestion 4) : page de suivi publique par lien secret (règles v46 : suiviColis lisible par lien seulement)
    // le code n'est gardé sur la demande que si la page de suivi a bien été écrite (jamais de lien mort envoyé au client)
    const code = d.suiviCode || (info ? codeSuivi() : "");
    let pageOk = false;
    if (code) {
      const fiche = ficheSuiviPublique(info, d);
      pageOk = await (fiche ? setDoc(doc(db, "suiviColis", code), { ...fiche, majLe: serverTimestamp() }) : deleteDoc(doc(db, "suiviColis", code))).then(() => !!fiche, () => false);
    }
    const champ = { tourneeGroupee: info || deleteField(), ...(pageOk && !d.suiviCode ? { suiviCode: code } : {}) };
    await updateDoc(doc(db, "demandes", id), champ).catch(() => {});
    if ((parId.get(id) || {}).uid) await updateDoc(doc(db, "suivi", id), champ).catch(() => {});
  }
}

export default function TourneesGroupees({ onRetour }) {
  const [tournees, setTournees] = useState(null);
  const [demandes, setDemandes] = useState(null);
  const [ouverte, setOuverte] = useState("");
  const [info, setInfo] = useState("");
  const [choix, setChoix] = useState({});
  const [dateNouvelle, setDateNouvelle] = useState(jourIsrael(3));
  useEffect(() => onSnapshot(REF(), (s) => setTournees(lireTournees(s.exists() ? s.data().json : "[]")), () => setTournees([])), []);
  useEffect(() => onSnapshot(refDemandes(), (s) => setDemandes(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setDemandes([])), []);
  const groupes = useMemo(() => (tournees && demandes ? grouperParSecteur(candidats(demandes, tournees)) : []), [tournees, demandes]);
  if (!tournees || !demandes) return <p className="admin-texte">Chargement…</p>;

  const agir = async (id, changer, apresOk) => {
    setInfo("");
    try {
      const r = await modifier(id, changer);
      if (r.erreur) return setInfo(r.erreur);
      if (r.aConfirmer) {
        if (window.confirm(r.aConfirmer)) return agir(id, (t) => changer(t, true), apresOk);
        return undefined;
      }
      await synchroniserClients(r.tournee, r.avant, demandes);
      if (apresOk) apresOk(r.tournee);
    } catch {
      setInfo("Enregistrement impossible. Vérifie la connexion puis réessaie.");
    }
    return undefined;
  };

  const creer = (g) => {
    const ids = g.demandes.filter((d) => choix[d.id] !== false).map((d) => d.id);
    if (!ids.length) return setInfo("Cochez au moins un colis.");
    const id = idTournee();
    return agir(id, () => ({ tournee: nouvelleTournee({ id, secteur: g.secteur, date: dateNouvelle, demandeIds: ids }) }), () => { setOuverte(id); setInfo("✓ Tournée créée. Vérifie la rentabilité, puis valide-la toi-même."); });
  };

  const t = tournees.find((x) => x.id === ouverte);
  if (t) return <Detail t={t} demandes={demandes} groupes={groupes} agir={agir} info={info} retour={() => { setOuverte(""); setInfo(""); }} />;

  const actives = tournees.filter((x) => ["preparation", "validee", "en_cours"].includes(x.statut));
  const closes = tournees.filter((x) => !["preparation", "validee", "en_cours"].includes(x.statut));
  return (
    <section className="tb-liste">
      {onRetour && <button type="button" className="tdb-retour" onClick={onRetour}>← Retour</button>}
      <h2>Tournées groupées</h2>
      <p className="tb-note tb-pad">Regroupe les colis Économique et Standard de plusieurs clients vers un même secteur. Tu vois la rentabilité de toute la tournée et tu la valides toi-même : rien ne part automatiquement.</p>
      {info && <p className="tb-note tb-pad" role="status">{info}</p>}

      <div className="tb-bloc">
        <h3>Mes tournées ({actives.length})</h3>
        {!actives.length && <p className="tb-note">Aucune tournée en cours.</p>}
        {actives.map((x) => <CarteTournee key={x.id} t={x} demandes={demandes} ouvrir={() => setOuverte(x.id)} />)}
      </div>

      <div className="tb-bloc">
        <h3>Colis à regrouper</h3>
        <label className="pm-champ">Date prévue pour une nouvelle tournée<input type="date" value={dateNouvelle} min={jourIsrael()} onChange={(e) => setDateNouvelle(e.target.value)} /></label>
        {!groupes.length && <p className="tb-note">Aucun colis en attente pour une tournée (livraisons, courses ou petits déménagements en formule Économique ou Standard, adresses localisées).</p>}
        {groupes.map((g) => (
          <div key={g.secteur} className="tb-bloc" style={{ margin: "10px 0" }}>
            <p style={{ margin: 0 }}><strong>{g.secteur}</strong> · {g.demandes.length} colis · {g.recettes} ₪ · ≈ {g.km} km de Netanya</p>
            {g.demandes.map((d) => (
              <label key={d.id} style={{ display: "flex", gap: 8, alignItems: "center", margin: "4px 0" }}>
                <input type="checkbox" checked={choix[d.id] !== false} onChange={(e) => setChoix({ ...choix, [d.id]: e.target.checked })} />
                <span>{d.nom || "Client"} · {d.serviceTitre || d.service} · {prixColis(d)} ₪ · {(d.details || {}).formuleLD || "—"}{d.date ? ` · souhaité le ${dateFr(d.date)}` : ""}</span>
              </label>
            ))}
            <button type="button" className="tb-bouton" onClick={() => creer(g)}>Créer une tournée vers {g.secteur}</button>
          </div>
        ))}
      </div>

      {closes.length > 0 && (
        <details className="tb-bloc">
          <summary>Tournées terminées ou annulées ({closes.length})</summary>
          {closes.map((x) => <CarteTournee key={x.id} t={x} demandes={demandes} ouvrir={() => setOuverte(x.id)} />)}
        </details>
      )}
    </section>
  );
}

function CarteTournee({ t, demandes, ouvrir }) {
  const p = planTournee(t, demandes);
  return (
    <button type="button" className="rp-correction" style={{ display: "block", width: "100%", textAlign: "left", margin: "6px 0" }} onClick={ouvrir}>
      <strong>{t.secteur} · {dateFr(t.date)}</strong> — {libelleStatutTournee(t.statut)}
      <br /><small>{p.colis} colis · {p.recettes} ₪ · {p.kmTotal} km · <span style={{ color: COULEURS[p.couleur] }}>{p.parHeure != null ? `${p.parHeure} ₪/h` : "—"}</span>{t.statut === "preparation" ? (p.rentable ? " · rentable ✓" : ` · il manque ${p.manque} ₪`) : ""}</small>
    </button>
  );
}

function Detail({ t, demandes, groupes, agir, info, retour }) {
  const parId = new Map(demandes.map((d) => [d.id, d]));
  const p = planTournee(t, demandes);
  const b = t.statut === "terminee" ? bilanTournee(t, demandes) : null;
  const [motifs, setMotifs] = useState({});
  const [seuil, setSeuil] = useState(t.seuilMinimum == null ? "" : String(t.seuilMinimum));
  const jour = jourIsrael();
  const maintenant = new Date().toISOString().slice(0, 16);
  const memeSecteur = (groupes.find((g) => g.secteur === t.secteur) || { demandes: [] }).demandes;
  const avantDepart = ["preparation", "validee"].includes(t.statut);
  const etatDe = (id) => (t.colis.find((c) => c.demandeId === id) || {}).etat;

  return (
    <section className="tb-liste">
      <button type="button" className="tdb-retour" onClick={retour}>← Toutes les tournées</button>
      <h2>{t.secteur} · {dateFr(t.date)}</h2>
      <p className="tb-note tb-pad"><strong>{libelleStatutTournee(t.statut)}</strong>{t.validationForcee ? " · validée sans atteindre le seuil" : ""}</p>
      {info && <p className="tb-note tb-pad" role="status">{info}</p>}

      <div className="tb-bloc">
        <h3>Rentabilité de la tournée entière</h3>
        <ul className="pm-resume">
          <li><span>Recettes ({p.colis} colis)</span><strong>{p.recettes} ₪</strong></li>
          <li><span>Distance (aller, arrêts, retour)</span><strong>{p.kmTotal} km</strong></li>
          <li><span>Durée estimée</span><strong>{Math.floor(p.minTotal / 60)} h {String(p.minTotal % 60).padStart(2, "0")}</strong></li>
          <li><span>Coût (1,30 ₪/km)</span><strong>- {p.cout} ₪</strong></li>
          <li><span>Gain</span><strong className={p.gain < 0 ? "bl-neg" : undefined}>{p.gain} ₪</strong></li>
          <li><span>Gain par heure</span><strong style={{ color: COULEURS[p.couleur] }}>{p.parHeure != null ? `${p.parHeure} ₪/h` : "—"}</strong></li>
          <li><span>Seuil de départ</span><strong>{p.seuil} ₪{t.seuilMinimum == null ? " (minimum rentable)" : " (fixé par toi)"}</strong></li>
        </ul>
        {avantDepart && <p className={p.rentable ? "tb-note" : "fi-alerte"}>{p.rentable ? "✓ Seuil atteint : la tournée est rentable." : `Il manque ${p.manque} ₪ pour atteindre le seuil. Ajoute des colis, ou valide quand même si tu le décides.`}</p>}
        {avantDepart && (
          <div className="tb-actions">
            <input inputMode="numeric" placeholder="Seuil en ₪ (vide = minimum rentable)" value={seuil} onChange={(e) => setSeuil(e.target.value.replace(/[^\d]/g, ""))} style={{ maxWidth: 220 }} />
            <button type="button" className="tb-bouton tb-clair" onClick={() => agir(t.id, (x) => ({ tournee: { ...x, seuilMinimum: seuil === "" ? null : Number(seuil) } }))}>Enregistrer le seuil</button>
            <input type="date" defaultValue={t.date} min={jour} onBlur={(e) => e.target.value && e.target.value !== t.date && agir(t.id, (x) => ({ tournee: { ...x, date: e.target.value } }))} aria-label="Date de la tournée" />
          </div>
        )}
      </div>

      <div className="tb-bloc">
        <h3>Arrêts dans l'ordre</h3>
        {!p.ordre.length && <p className="tb-note">Aucun arrêt.</p>}
        <ol>
          {p.ordre.map((a) => (
            <li key={a.id}>{a.sorte === "prendre" ? "📥 Récupérer" : "📦 Livrer"} · {parId.get(a.demande)?.nom || ""} · {(a.lieu && a.lieu.label) || ""} · <a href={lienWazePoint(a.lieu)} target="_blank" rel="noopener noreferrer">Waze</a></li>
          ))}
        </ol>
        <p className="tb-note">Départ et retour : Netanya.</p>
      </div>

      <div className="tb-bloc">
        <h3>Colis ({t.colis.length})</h3>
        {t.colis.map((c) => {
          const d = parId.get(c.demandeId);
          if (!d) return <p key={c.demandeId} className="tb-note">Demande {c.demandeId} introuvable (supprimée ?).</p>;
          const sorte = t.statut === "preparation" ? "inscrit" : t.statut === "validee" ? "depart" : c.etat === "livre" ? "livre" : c.etat === "non_livre" ? "non_livre" : "";
          const wa = sorte ? lienWhatsApp(d.telephone, messageClient(sorte, d, t, lienSuiviColis(d.suiviCode, window.location.origin))) : null;
          return (
            <div key={c.demandeId} className="tb-bloc" style={{ margin: "8px 0" }}>
              <p style={{ margin: 0 }}><strong>{d.nom || "Client"}</strong> · {prixColis(d)} ₪ · {secteurDe(d)?.ville || ""} · <em>{libelleEtatColis(c.etat)}</em>{c.motif ? ` (${c.motif})` : ""}</p>
              <div className="tb-actions" style={{ marginTop: 6 }}>
                {wa && <a className="tb-bouton tb-clair" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                {d.suiviCode && <a className="tb-bouton tb-clair" href={lienSuiviColis(d.suiviCode, window.location.origin)} target="_blank" rel="noopener noreferrer">🔗 Page de suivi</a>}
                {t.statut === "en_cours" && c.etat !== "livre" && <button type="button" className="tb-bouton" onClick={() => agir(t.id, (x) => changerEtatColis(x, c.demandeId, "livre", { jour }))}>✅ Livré</button>}
                {t.statut === "en_cours" && c.etat !== "a_repasser" && <button type="button" className="tb-bouton tb-clair" onClick={() => agir(t.id, (x) => changerEtatColis(x, c.demandeId, "a_repasser", { jour }))}>↩︎ À repasser</button>}
                {t.statut === "en_cours" && c.etat !== "non_livre" && (
                  <>
                    <input placeholder="Motif (absent, adresse…)" value={motifs[c.demandeId] || ""} onChange={(e) => setMotifs({ ...motifs, [c.demandeId]: e.target.value })} style={{ maxWidth: 180 }} />
                    <button type="button" className="tb-bouton tb-clair" onClick={() => agir(t.id, (x) => changerEtatColis(x, c.demandeId, "non_livre", { motif: motifs[c.demandeId] || "", jour }))}>✖ Non livré</button>
                  </>
                )}
                {!["terminee", "annulee"].includes(t.statut) && c.etat !== "express" && <button type="button" className="tb-bouton tb-clair" onClick={() => window.confirm("Passer ce colis en livraison Express (trajet dédié) ? Il sort de la tournée ; pense à revoir son prix dans Demandes.") && agir(t.id, (x) => changerEtatColis(x, c.demandeId, "express", { jour }))}>⚡ Passer en Express</button>}
                {avantDepart && <button type="button" className="tb-bouton tb-danger" onClick={() => agir(t.id, (x) => retirerColis(x, c.demandeId))}>Retirer</button>}
              </div>
            </div>
          );
        })}
        {avantDepart && memeSecteur.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <p className="tb-note">Autres colis vers {t.secteur} :</p>
            {memeSecteur.filter((d) => !etatDe(d.id)).map((d) => (
              <button key={d.id} type="button" className="tb-bouton tb-clair" style={{ margin: 4 }} onClick={() => agir(t.id, (x) => ajouterColis(x, d.id))}>+ {d.nom || "Client"} · {prixColis(d)} ₪</button>
            ))}
          </div>
        )}
      </div>

      {b && (
        <div className="tb-bloc">
          <h3>Bilan de la tournée</h3>
          <ul className="pm-resume">
            {ETATS_COLIS.filter((e) => b.parEtat[e.v]).map((e) => <li key={e.v}><span>{e.l}</span><strong>{b.parEtat[e.v]}</strong></li>)}
            <li><span>Recettes des colis livrés</span><strong>{b.recettesLivrees} ₪</strong></li>
            <li><span>Coût de la tournée</span><strong>- {b.cout} ₪</strong></li>
            <li><span>Gain</span><strong className={b.gain < 0 ? "bl-neg" : undefined}>{b.gain} ₪</strong></li>
            <li><span>Gain par heure</span><strong style={{ color: COULEURS[b.couleur] }}>{b.parHeure != null ? `${b.parHeure} ₪/h` : "—"}</strong></li>
          </ul>
          <p className="tb-note">Pense à encaisser chaque colis livré dans Demandes (fin de course) : c'est ce qui compte dans tes Finances.</p>
        </div>
      )}

      <div className="tb-actions tb-pad">
        {t.statut === "preparation" && <button type="button" className="tb-bouton" onClick={() => agir(t.id, (x, forcer) => validerTournee(x, planTournee(x, demandes), { forcer: !!forcer, maintenant }))}>✔ Valider la tournée (départ confirmé)</button>}
        {t.statut === "validee" && <button type="button" className="tb-bouton" onClick={() => agir(t.id, (x) => changerStatut(x, "en_cours"))}>🚗 Je pars</button>}
        {t.statut === "validee" && <button type="button" className="tb-bouton tb-clair" onClick={() => agir(t.id, (x) => changerStatut(x, "preparation"))}>Remettre en préparation</button>}
        {t.statut === "en_cours" && <button type="button" className="tb-bouton" onClick={() => agir(t.id, (x) => changerStatut(x, "terminee", maintenant))}>🏁 Terminer la tournée</button>}
        {["preparation", "validee"].includes(t.statut) && <button type="button" className="tb-bouton tb-danger" onClick={() => window.confirm("Annuler cette tournée ? Les colis redeviennent disponibles pour une autre tournée.") && agir(t.id, (x) => changerStatut(x, "annulee"))}>Annuler la tournée</button>}
      </div>
      <p className="tb-note tb-pad">Statuts possibles : {STATUTS_TOURNEE.map((s) => s.l).join(" · ")}.</p>
    </section>
  );
}
