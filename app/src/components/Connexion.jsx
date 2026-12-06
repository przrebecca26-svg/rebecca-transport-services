import { useState } from "react";
import { lireLienResto } from "../pricing/restos.js";

// 6 déc. 2026 (Rebecca) : UNE SEULE appli (et un seul site) pour tout le monde — #/connexion :
// cliente (Mon compte), professionnel partenaire / équipe Rebecca Services / coursier (même connexion que l'admin :
// chacun arrive dans SON espace selon son compte), restaurant partenaire (son lien privé, gardé sur ce téléphone).
const CLE = "rs-resto-cle";
const lireCle = () => { try { return localStorage.getItem(CLE) || ""; } catch { return ""; } };

export default function Connexion({ onCompte, onAccueil }) {
  const [lien, setLien] = useState("");
  const [erreur, setErreur] = useState("");
  const cleGardee = lireCle();
  const ouvrirResto = (cle) => { window.location.hash = `#/resto/${cle}`; };
  const valider = () => {
    const h = String(lien || "").trim();
    const cle = lireLienResto(h.includes("#") ? h.slice(h.indexOf("#")) : `#/resto/${h}`);
    if (!cle) { setErreur("Lien non reconnu : collez le lien reçu par e-mail ou WhatsApp (il contient « /resto/ »)."); return; }
    try { localStorage.setItem(CLE, cle); } catch { /* navigation privée */ }
    ouvrirResto(cle);
  };
  const carte = { display: "block", width: "100%", textAlign: "left", margin: "10px 0", padding: "16px 18px", borderRadius: 18 };
  return (
    <section className="carte" style={{ padding: 18 }}>
      <h2>🔑 Se connecter</h2>
      <p className="aide">Choisissez votre espace.</p>
      <button type="button" className="bouton-secondaire" style={carte} onClick={onCompte}><b>👤 Je suis cliente / client</b><br /><small>Mes demandes, mes rendez-vous, mon crédit, mes cartes cadeaux.</small></button>
      <a className="bouton-secondaire" style={carte} href="#/admin"><b>💼 Professionnel partenaire</b><br /><small>Mon espace pro : ma vitrine, mon agenda, mes statistiques.</small></a>
      <div className="bouton-secondaire" style={{ ...carte, cursor: "default" }}>
        <b>🍽️ Restaurant partenaire</b><br />
        {cleGardee ? (
          <button type="button" className="bouton" style={{ marginTop: 10 }} onClick={() => ouvrirResto(cleGardee)}>Ouvrir mon espace restaurant</button>
        ) : (
          <>
            <small>Collez le lien de votre espace (reçu par e-mail ou WhatsApp). Il sera gardé sur ce téléphone.</small>
            <input value={lien} onChange={(e) => { setLien(e.target.value); setErreur(""); }} placeholder="https://rebeccaservices.com/#/resto/…" style={{ width: "100%", marginTop: 8 }} />
            <button type="button" className="bouton" style={{ marginTop: 8 }} onClick={valider}>Ouvrir mon espace restaurant</button>
            {erreur && <p className="erreur" role="alert">{erreur}</p>}
          </>
        )}
      </div>
      <a className="bouton-secondaire" style={carte} href="#/admin"><b>🛵 Équipe Rebecca Services et coursiers</b><br /><small>Connexion de l'équipe.</small></a>
      <button type="button" className="lien" onClick={onAccueil}>← Accueil</button>
    </section>
  );
}
