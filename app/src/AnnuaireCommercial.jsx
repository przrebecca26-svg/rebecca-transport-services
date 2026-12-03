import { useMemo, useState } from "react";
import { useVueCommerciale, useCategoriesPros } from "./prosBase.js";
import { useVitrineRestos } from "./vitrineRestosBase.js";
import { useGrilleDigitalPro } from "./components/DigitalPro.jsx";
import { useReglagesClub } from "./clubBase.js";
import { presentationClub } from "./pricing/club.js";
import { FORMULES_PRO, libelleFormule, nomCategorie, sansAccents } from "./pricing/pros.js";
import { LIENS_PROSPECTION } from "./pricing/prospection.js";
import { lienWhatsApp } from "./pricing/navigation.js";
import "./partenariat.css";

// ANNUAIRE ET OFFRES (espace de l'équipe commerciale, 3 déc. 2026, demande de Rebecca pour Jérémy)
// Mêmes données que Rebecca, en lecture seule et sans rien de privé : annuaire (coordonnées commerciales), restaurants
// partenaires, formules Référencement / Vitrine / Business / Pack Pro (grille Digital en vigueur), Club Partenaires,
// liens d'inscription. Les documents (y compris coursiers partenaires) sont dans « Mes supports commerciaux ».
const shek = (n) => `${Number(n || 0).toLocaleString("fr-FR")} ₪`;

function Pros({ fiches, categories, nomMoi }) {
  const [texte, setTexte] = useState("");
  const [formule, setFormule] = useState("");
  const l = useMemo(() => (fiches || []).filter((f) => (!formule || f.formule === formule) && (!sansAccents(texte) || sansAccents(`${f.nomCommercial} ${f.metier} ${f.villes} ${nomCategorie(categories, f.categorie)}`).includes(sansAccents(texte)))).sort((a, b) => a.nomCommercial.localeCompare(b.nomCommercial, "fr")), [fiches, texte, formule, categories]);
  if (!fiches) return <p className="tb-note">Chargement…</p>;
  return (
    <div className="pp-bloc">
      <label className="champ"><span>Rechercher</span><input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="nom, métier, ville…" /></label>
      <label className="champ"><span>Formule</span><select value={formule} onChange={(e) => setFormule(e.target.value)}><option value="">Toutes</option>{FORMULES_PRO.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}</select></label>
      <p className="tb-note">{l.length} professionnel(s) · statut, formule et coordonnées commerciales (rien de privé).</p>
      {l.map((f) => {
        const tel = f.whatsapp || f.telephone;
        return (
          <div key={f.id} className="pp-bloc" style={{ margin: "6px 0", padding: 12 }}>
            <b>{f.nomCommercial}</b>{f.activiteRS ? " · Activité Rebecca Services" : ""}
            <br /><small>{nomCategorie(categories, f.categorie)}{f.metier ? ` · ${f.metier}` : ""}{f.villes ? ` · ${f.villes}` : ""} · {libelleFormule(f.formule)} · {f.statut === "accepte" ? (f.actif ? "dans l'annuaire" : "validé, en pause") : "inscription en cours"}</small>
            <div className="tb-actions">
              {tel && lienWhatsApp(tel, "") && <a className="bouton-secondaire" href={lienWhatsApp(tel, `Bonjour ${f.prenom || ""}, c'est ${nomMoi || "l'équipe"} de Rebecca Services.`)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
              {f.telephone && <a className="bouton-secondaire" href={`tel:${f.telephone.replace(/[^\d+]/g, "")}`}>📞 Appeler</a>}
              {f.email && <a className="bouton-secondaire" href={`mailto:${f.email}`}>✉️ E-mail</a>}
              {f.siteDigital && <a className="bouton-secondaire" href={f.siteDigital} target="_blank" rel="noopener noreferrer">🌐 Sa vitrine</a>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Offres() {
  const g = useGrilleDigitalPro();
  const club = useReglagesClub();
  const pres = club ? presentationClub(club) : null;
  const ligne = (nom, x) => <li key={nom}><b>{nom}</b> : {shek(x.creation)} de création + {shek(x.mois)} / mois</li>;
  return (
    <>
      <div className="pp-bloc">
        <h3>Formules des professionnels (grille en vigueur)</h3>
        <ul>
          <li><b>Référencement</b> : fiche dans l'annuaire, gratuite (validée par Rebecca).</li>
          {ligne("Vitrine", g.vitrine)}{ligne("Business", g.business)}{ligne(`Pack Pro (${(g.packPro && g.packPro.contenu) || ""})`, g.packPro)}
        </ul>
        <p className="tb-note">Modules Business : {(g.modules || []).map((m) => `${m.nom} ${shek(m.creation)} + ${shek(m.mois)}/mois`).join(" · ")}. Engagement {g.engagementMois || 6} mois.</p>
        <p className="tb-note">Toute remise ou offre particulière se valide avec Rebecca.</p>
      </div>
      {pres && club.actif && (
        <div className="pp-bloc">
          <h3>🤝 {pres.titre}</h3>
          <p>{pres.accroche}</p>
          <ul>{pres.lignes.map((x) => <li key={x.libelle}><b>{x.libelle}</b> : {x.valeur}</li>)}</ul>
          <p className="tb-note">{pres.validite} Crédits ni remboursables ni convertibles en espèces. Validation par Rebecca.</p>
        </div>
      )}
      <div className="pp-bloc">
        <h3>Liens à envoyer</h3>
        {LIENS_PROSPECTION.map((x) => (
          <div key={x.v} className="tb-actions" style={{ alignItems: "center" }}>
            <span style={{ flex: 1 }}>{x.l}</span>
            <a className="bouton-secondaire" href={`https://wa.me/?text=${encodeURIComponent(`${x.l} : ${x.lien}`)}`} target="_blank" rel="noopener noreferrer">💬</a>
            <a className="bouton-secondaire" href={`mailto:?subject=${encodeURIComponent("Rebecca Services")}&body=${encodeURIComponent(`${x.l} : ${x.lien}`)}`}>✉️</a>
          </div>
        ))}
        <p className="tb-note">Coursiers partenaires : le recrutement est fermé au public. Tu peux présenter les documents « Coursiers partenaires » (Mes supports commerciaux), sans envoyer de lien d'inscription.</p>
      </div>
    </>
  );
}

function Restos() {
  const l = useVitrineRestos();
  if (!l) return <p className="tb-note">Chargement…</p>;
  return (
    <div className="pp-bloc">
      <h3>Restaurants et traiteurs partenaires ({l.length})</h3>
      {!l.length && <p className="tb-note">Aucun restaurant visible pour l'instant.</p>}
      {l.map((r) => <p key={r.id} className="tb-note"><b>{r.nom}</b>{r.ville ? ` · ${r.ville}` : ""}{r.page ? <> · <a href={r.page} target="_blank" rel="noopener noreferrer">sa page</a></> : ""}</p>)}
    </div>
  );
}

export default function AnnuaireCommercial({ nomMoi = "" }) {
  const fiches = useVueCommerciale(true);
  const categories = useCategoriesPros();
  const [vue, setVue] = useState("pros");
  return (
    <section>
      <div className="pp-bloc">
        <h2>🤝 Annuaire et offres</h2>
        <div className="tb-actions">
          {[["pros", "Professionnels"], ["restos", "Restaurants"], ["offres", "Formules, Club, liens"]].map(([v, l]) => <button key={v} type="button" className={vue === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setVue(v)}>{l}</button>)}
        </div>
      </div>
      {vue === "pros" && <Pros fiches={fiches} categories={categories || []} nomMoi={nomMoi} />}
      {vue === "restos" && <Restos />}
      {vue === "offres" && <Offres />}
    </section>
  );
}
