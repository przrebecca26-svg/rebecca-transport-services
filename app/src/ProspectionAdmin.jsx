// PROSPECTION COMMERCIALE (admin, Rebecca seule) - reconstruction du 3 decembre 2026. Logique : pricing/prospection.js.
// Donnees : collection « prospects » (regles v43 : lecture et ecriture par Rebecca seule).
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import SupportsCommerciaux from "./SupportsCommerciaux.jsx";
import { useContratsRestos } from "./contratsRestosBase.js";
import { aujourdhuiIsrael, enregistrerDossiers, useCategoriesPros, useDossiersPros, useVueCommerciale } from "./prosBase.js";
import { lireCommercial } from "./pricing/espaceEquipe.js";
import { FORMULES_PRO, INTERETS_PRO, libelleFormule, libellesInterets, nomCategorie } from "./pricing/pros.js";
import { lienWhatsApp } from "./pricing/navigation.js";
import {
  STATUTS_PROSPECT, SOURCES_PROSPECT, TYPES_ECHANGE, LIENS_PROSPECTION, doublonsProspect, filtrerParAuteur, ajouterEchange, conversionPossible, dossierDepuisProspect, erreursProspect,
  filtrerProspects, inscritsGratuits, libelleEchange, libelleSource, libelleStatutProspect, lireProspects, messageInscrit, messageRelance,
  normaliserProspect, nouvelIdProspect, etapesProspect, contratRestoDuProspect, lienContratProspect, prochaineRelance, prospectDepuisInscrit, prospectVide, rdvAVenir, relancesAFaire, relancesPrevues, statsProspection,
} from "./pricing/prospection.js";

const fr = (d) => (d ? d.split("-").reverse().join("/") : "");
const shek = (n) => `${Number(n || 0).toLocaleString("fr-FR")} ₪`;

function useProspects() {
  const [l, setL] = useState(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => onSnapshot(collection(db, "prospects"), (s) => { setErreur(false); setL(lireProspects(s.docs.map((x) => ({ id: x.id, json: x.data().json })))); }, () => { setErreur(true); setL([]); }), []);
  return { liste: l, erreur };
}
const enregistrerProspect = (p) => {
  const propre = normaliserProspect({ ...p, majLeMs: Date.now() });
  return setDoc(doc(db, "prospects", propre.id), { json: JSON.stringify(propre), majLe: serverTimestamp() });
};
const supprimerProspect = (id) => deleteDoc(doc(db, "prospects", id));

function Champ({ label, children, erreur }) {
  return (
    <label className="champ">
      <span>{label}</span>
      {children}
      {erreur && <small style={{ color: "#e05a5a" }}>{erreur}</small>}
    </label>
  );
}

/* ---------- Fiche d'un prospect ---------- */
function FicheProspect({ initial, categories, dossiers, onFermer, auj, moi, tous = [], ecriture = true, admin = true }) {
  const [p, setP] = useState(initial);
  const [e, setE] = useState({});
  const [info, setInfo] = useState("");
  const [ech, setEch] = useState({ date: auj, type: "whatsapp", texte: "" });
  const [supports, setSupports] = useState(false);
  const contrats = useContratsRestos(admin && initial.activite === "restaurants");
  const maj = (k, v) => setP({ ...p, [k]: v });
  const enregistrer = async (q0 = p, message = "✓ Enregistré.") => {
    if (!ecriture) { setInfo("Tu peux consulter ce prospect ; Rebecca ne t'a pas donné le droit de le modifier."); return false; }
    // 3 déc. 2026 : l'auteur reste celui qui a créé le prospect ; « modifié par » garde la trace de l'autre
    const q = { ...q0, par: q0.creeLeMs ? q0.par : moi.id, parNom: q0.creeLeMs ? q0.parNom : moi.nom, modifiePar: moi.nom };
    const err = erreursProspect(q);
    setE(err);
    if (Object.keys(err).length) { setInfo("Corrige les champs en rouge."); return false; }
    try { await enregistrerProspect(q); setP(q); setInfo(message); return true; } catch (x) { setInfo("Enregistrement impossible. Vérifie la connexion (règles v44 publiées ?)."); return false; }
  };
  const ajouter = async () => {
    if (!ech.texte.trim() && ech.type === "note") return setInfo("Écris la note avant de l'ajouter.");
    const q = ajouterEchange(p, ech);
    setEch({ ...ech, texte: "" });
    await enregistrer(q, "✓ Échange ajouté.");
    return undefined;
  };
  const r = prochaineRelance(p, auj);
  const tel = p.telephone;
  const conv = conversionPossible(p);
  const convertir = async () => {
    if (!conv.possible) return setInfo(conv.raison);
    const d = dossierDepuisProspect(p);
    try {
      await enregistrerDossiers([d, ...(dossiers || [])], categories);
      const q = ajouterEchange({ ...p, dossierCree: d.id }, { date: auj, type: "note", texte: `Dossier partenaire créé (Brouillon) dans l'Annuaire des professionnels` });
      await enregistrer(q, "✓ Dossier partenaire créé en « Brouillon » dans l'Annuaire des professionnels. Complète-le (osek pour une formule payante, photos) puis accepte-le.");
    } catch (x) { setInfo("Création du dossier impossible. Vérifie la connexion."); }
    return undefined;
  };
  const supprimer = async () => {
    if (!window.confirm || !window.confirm(`Supprimer définitivement le prospect « ${p.nom || p.contact} » ?`)) return;
    try { await supprimerProspect(p.id); onFermer(); } catch (x) { setInfo("Suppression impossible."); }
  };
  if (supports) return (
    <div>
      <button type="button" className="tdb-retour" onClick={() => setSupports(false)}>← Fiche de {p.nom || p.contact || "ce prospect"}</button>
      <SupportsCommerciaux lecture={!admin} filtreProspect={{ nom: p.nom || p.contact, activite: p.activite === "restaurants" ? "restos" : "" }} />
    </div>
  );
  return (
    <div className="pp-bloc">
      <button type="button" className="tdb-retour" onClick={onFermer}>← Tous les prospects</button>
      <h3 style={{ marginBottom: 4 }}>{p.nom || p.contact || "Nouveau prospect"}</h3>
      <p className="tb-note">{libelleStatutProspect(p.statut)} · {libelleSource(p.source)}{p.proId ? " · fiche dans l'annuaire" : ""}{p.dossierCree ? " · dossier partenaire créé" : ""} · démarché par {p.parNom || "Rebecca"}{p.modifiePar ? ` (modifié par ${p.modifiePar})` : ""}</p>
      {(() => { const d = doublonsProspect(p, tous, dossiers || []); return d.length > 0 ? <p className="sc-alerte" role="alert">⚠️ Déjà connu : {d.map((x) => `${x.nom} (${x.type === "pro" ? "dans l'annuaire" : `prospect de ${x.par}`})`).join(", ")}. Vérifie avant de démarcher.</p> : null; })()}
      {(() => {
        const contrat = admin ? contratRestoDuProspect(p, contrats || []) : null;
        const fiche = (dossiers || []).find((d) => d.id && (d.id === p.dossierCree || d.id === p.proId)) || null;
        const et = etapesProspect(p, { contrat, fiche });
        return (
          <div className="pp-bloc" style={{ margin: "8px 0" }}>
            <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Parcours : {et.perdu ? "clos (pas intéressé)" : `${et.faites} / ${et.total} étapes`}</p>
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              {et.etapes.map((x) => <li key={x.v} style={{ opacity: x.fait ? 1 : 0.65 }}>{x.fait ? "✅" : "⬜"} {x.l}{x.optionnel ? " (facultatif)" : ""}</li>)}
            </ol>
            {et.prochaine && <p className="tb-note" role="status"><b>Prochaine étape :</b> {et.prochaine.action}</p>}
            {contrat && <p className="tb-note">📄 Contrat restaurant {contrat.statut === "valide" ? "validé" : "signé, à valider dans Partenaires › Restaurants"}.</p>}
            {et.signerAuto && ecriture && <button type="button" className="bouton-secondaire" onClick={() => enregistrer({ ...p, statut: "signe", signeLe: p.signeLe || auj }, "✓ Passé à « Signé » (contrat restaurant reçu).")}>Passer à « Signé » (contrat reçu)</button>}
          </div>
        );
      })()}
      {r && <p className="tb-note" role="status">🔔 Relance {r.rang} ({r.jours === 3 ? "J+3" : "J+10"}) : {r.aujourdhui ? "aujourd'hui" : r.enRetard ? `en retard depuis le ${fr(r.date)}` : `le ${fr(r.date)}`}{r.decalee ? " (décalée après Chabbat ou une fête)" : ""}</p>}
      {tel && (
        <div className="tb-actions">
          <a className="bouton-secondaire" href={lienWhatsApp(tel, p.source === "inscrit" && !p.premierContact ? messageInscrit(p) : messageRelance(p, r ? r.rang : 1))} target="_blank" rel="noopener noreferrer">💬 Message WhatsApp prêt</a>
          <a className="bouton-secondaire" href={`tel:${tel}`}>📞 Appeler</a>
        </div>
      )}
      <div className="tb-actions"><button type="button" className="bouton-secondaire" onClick={() => setSupports(true)}>🗂 Supports commerciaux (catalogues, grilles, visuels)</button></div>
      {tel && <div className="tb-actions">{(() => { const k = lienContratProspect(p); return <a className="bouton-secondaire" href={lienWhatsApp(tel, `Bonjour ${p.contact || ""}, voici ${k.l} :\n${k.lien}`)} target="_blank" rel="noopener noreferrer">📄 Contrat</a>; })()}{LIENS_PROSPECTION.slice(0, 2).map((x) => <a key={x.v} className="bouton-secondaire" href={lienWhatsApp(tel, `Bonjour ${p.contact || ""}, voici le lien : ${x.l}\n${x.lien}`)} target="_blank" rel="noopener noreferrer">🔗 {x.v === "pros" ? "Lien inscription pros" : "Lien restaurants"}</a>)}</div>}

      <h4>Coordonnées</h4>
      <Champ label="Commerce ou activité" erreur={e.nom}><input value={p.nom} onChange={(x) => maj("nom", x.target.value)} /></Champ>
      <Champ label="Personne à contacter"><input value={p.contact} onChange={(x) => maj("contact", x.target.value)} /></Champ>
      <Champ label="Téléphone (WhatsApp)" erreur={e.telephone}><input inputMode="tel" value={p.telephone} onChange={(x) => maj("telephone", x.target.value)} /></Champ>
      <Champ label="E-mail"><input type="email" value={p.email} onChange={(x) => maj("email", x.target.value)} /></Champ>
      <Champ label="Ville"><input value={p.ville} onChange={(x) => maj("ville", x.target.value)} /></Champ>
      <Champ label="Activité">
        <select value={p.activite} onChange={(x) => maj("activite", x.target.value)}>
          <option value="">—</option>
          {(categories || []).map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nom}</option>)}
        </select>
      </Champ>
      <Champ label="Métier précis"><input value={p.metier} onChange={(x) => maj("metier", x.target.value)} /></Champ>
      <Champ label="Origine">
        <select value={p.source} onChange={(x) => maj("source", x.target.value)}>
          {SOURCES_PROSPECT.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
        </select>
      </Champ>
      <fieldset className="champ" style={{ border: 0, padding: 0 }}>
        <span>Ce qui l'intéresse</span>
        {INTERETS_PRO.map((i) => (
          <label key={i.v} style={{ display: "block" }}>
            <input type="checkbox" checked={p.interets.includes(i.v)} onChange={(x) => maj("interets", x.target.checked ? [...p.interets, i.v] : p.interets.filter((v) => v !== i.v))} /> {i.l}
          </label>
        ))}
      </fieldset>

      <h4>Offre proposée</h4>
      <Champ label="Formule">
        <select value={p.formuleProposee} onChange={(x) => maj("formuleProposee", x.target.value)}>
          <option value="">— pas encore —</option>
          {FORMULES_PRO.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}
        </select>
      </Champ>
      <Champ label="Modules"><input value={p.modules} onChange={(x) => maj("modules", x.target.value)} placeholder="agenda, catalogue…" /></Champ>
      <Champ label="Détail de l'offre (remise, mois offerts…)"><textarea rows={3} value={p.offre} onChange={(x) => maj("offre", x.target.value)} /></Champ>
      <Champ label="Montant proposé (₪, facultatif)"><input inputMode="decimal" value={p.montant == null ? "" : p.montant} onChange={(x) => maj("montant", x.target.value === "" ? null : x.target.value)} /></Champ>

      <h4>Suivi</h4>
      <Champ label="Statut">
        <select value={p.statut} onChange={(x) => setP({ ...p, statut: x.target.value, signeLe: x.target.value === "signe" && !p.signeLe ? auj : p.signeLe })}>
          {STATUTS_PROSPECT.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
        </select>
      </Champ>
      {p.statut === "perdu" && <Champ label="Pourquoi" erreur={e.motifPerdu}><input value={p.motifPerdu} onChange={(x) => maj("motifPerdu", x.target.value)} /></Champ>}
      {p.statut === "signe" && <Champ label="Signé le"><input type="date" value={p.signeLe} onChange={(x) => maj("signeLe", x.target.value)} /></Champ>}
      <Champ label="Rendez-vous : date" erreur={e.rdv}><input type="date" value={p.rdv.date} onChange={(x) => maj("rdv", { ...p.rdv, date: x.target.value })} /></Champ>
      <Champ label="Rendez-vous : heure"><input type="time" value={p.rdv.heure} onChange={(x) => maj("rdv", { ...p.rdv, heure: x.target.value })} /></Champ>
      <Champ label="Rendez-vous : lieu"><input value={p.rdv.lieu} onChange={(x) => maj("rdv", { ...p.rdv, lieu: x.target.value })} /></Champ>
      {p.premierContact && (
        <p className="tb-note">Premier contact le {fr(p.premierContact)}. Relances : {relancesPrevues(p).map((x) => `${x.rang === 1 ? "J+3" : "J+10"} le ${fr(x.date)}${x.faite ? " ✓" : ""}`).join(" · ")}</p>
      )}

      <div className="tb-actions">
        <button type="button" className="pp-bouton" onClick={() => enregistrer()}>Enregistrer</button>
        {admin && p.statut === "signe" && <button type="button" className="bouton-secondaire" onClick={convertir}>🤝 Convertir en partenaire</button>}
        {admin && initial.creeLeMs > 0 && <button type="button" className="bouton-secondaire" onClick={supprimer}>Supprimer</button>}
      </div>
      {p.statut === "signe" && !conv.possible && <p className="tb-note">{conv.raison}</p>}
      {info && <p className="tb-note" role="status">{info}</p>}

      <h4>Historique des échanges</h4>
      <div className="tb-actions" style={{ alignItems: "flex-end" }}>
        <Champ label="Date"><input type="date" value={ech.date} onChange={(x) => setEch({ ...ech, date: x.target.value })} /></Champ>
        <Champ label="Type">
          <select value={ech.type} onChange={(x) => setEch({ ...ech, type: x.target.value })}>
            {TYPES_ECHANGE.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
        </Champ>
      </div>
      <Champ label="Ce qui s'est dit"><textarea rows={2} value={ech.texte} onChange={(x) => setEch({ ...ech, texte: x.target.value })} /></Champ>
      <button type="button" className="bouton-secondaire" onClick={ajouter}>+ Ajouter l'échange</button>
      {!p.echanges.length && <p className="tb-note">Aucun échange pour l'instant.</p>}
      {p.echanges.map((x, i) => <p key={i} className="tb-note"><b>{fr(x.date)}</b> · {libelleEchange(x.type)}{x.texte ? ` · ${x.texte}` : ""}</p>)}
    </div>
  );
}

/* ---------- Statistiques ---------- */
function Statistiques({ prospects, auj }) {
  const s = statsProspection(prospects, auj);
  return (
    <div className="pp-bloc">
      <h3>📊 Statistiques</h3>
      <p className="tb-note">{s.total} prospect(s) · {s.enCours} en cours · taux de signature {s.tauxSignature == null ? "—" : `${s.tauxSignature} %`} · {s.signesCeMois} signé(s) ce mois-ci</p>
      <p className="tb-note">🔔 {s.relancesAFaire} relance(s) à faire, dont {s.relancesEnRetard} en retard · 📅 {s.rdvAVenir} rendez-vous à venir{s.montantSigne ? ` · ${shek(s.montantSigne)} signés (montants saisis)` : ""}</p>
      <p className="tb-note"><b>Par statut :</b> {STATUTS_PROSPECT.map((x) => `${x.l} ${s.parStatut[x.v]}`).join(" · ")}</p>
      <p className="tb-note"><b>Par origine :</b> {SOURCES_PROSPECT.map((x) => `${x.l} ${s.parSource[x.v]}`).join(" · ")}</p>
      <p className="tb-note"><b>Formules proposées (signées) :</b> {FORMULES_PRO.map((f) => `${f.l} ${s.parFormule[f.v]} (${s.signesFormule[f.v]})`).join(" · ")}</p>
    </div>
  );
}

/* ---------- Inscrits gratuits ---------- */
function InscritsGratuits({ dossiers, prospects, categories, onOuvrir, moi = { id: "rebecca", nom: "Rebecca" }, ecriture = true }) {
  const [info, setInfo] = useState("");
  const l = inscritsGratuits(dossiers || [], prospects);
  const creer = async (d) => {
    const p = { ...prospectDepuisInscrit(d), par: moi.id, parNom: moi.nom };
    try { await enregistrerProspect(p); onOuvrir(p); } catch (x) { setInfo("Création impossible. Vérifie la connexion (règles v43 publiées ?)."); }
  };
  return (
    <div className="pp-bloc">
      <h3>🆓 Professionnels inscrits gratuitement</h3>
      <p className="tb-note">Inscrits en Référencement (gratuit). Ceux qui ont coché des centres d'intérêt apparaissent en premier : ce sont eux à qui proposer Vitrine, Business, Pack Pro ou des modules.</p>
      {info && <p className="tb-note" role="status">{info}</p>}
      {!l.length && <p className="tb-note">Aucun professionnel inscrit gratuitement pour l'instant.</p>}
      {l.map(({ dossier: d, prospect }) => (
        <div key={d.id} style={{ borderTop: "1px solid rgba(0,0,0,.08)", padding: "8px 0" }}>
          <b>{d.nomCommercial}</b> <small>· {nomCategorie(categories, d.categorie)}{d.metier ? ` · ${d.metier}` : ""} · {Array.isArray(d.villes) ? d.villes.join(", ") : d.villes}</small>
          <br />
          <small>{libellesInterets(d.interets).length ? `💡 ${libellesInterets(d.interets).join(", ")}` : "Aucun centre d'intérêt indiqué"}</small>
          <div className="tb-actions">
            {prospect
              ? <button type="button" className="bouton-secondaire" onClick={() => onOuvrir(prospect)}>Voir le suivi ({libelleStatutProspect(prospect.statut)})</button>
              : ecriture && <button type="button" className="pp-bouton" onClick={() => creer(d)}>+ Démarcher</button>}
            {(d.whatsapp || d.telephone) && <a className="bouton-secondaire" href={lienWhatsApp(d.whatsapp || d.telephone, messageInscrit(prospect || prospectDepuisInscrit(d, 0)))} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Écran principal ---------- */
// 3 déc. 2026 (Rebecca) : membre = Jérémy (droits « prospection » / « prospectionEcriture ») : mêmes prospects que
// Rebecca, auteur noté, alerte « déjà connu » ; sans les dossiers privés (vue commerciale à la place).
export default function ProspectionAdmin({ membre = null }) {
  const admin = !membre;
  const droits = membre ? lireCommercial(membre.commercial) : { prospectionEcriture: true };
  const moi = membre ? { id: membre.id, nom: membre.nom || "Équipe" } : { id: "rebecca", nom: "Rebecca" };
  const { liste, erreur } = useProspects();
  const dossiersPrives = useDossiersPros(admin);
  const vue2 = useVueCommerciale(!admin);
  const dossiers = admin ? dossiersPrives : vue2;
  const [auteur, setAuteur] = useState("");
  const categories = useCategoriesPros();
  const [vue, setVue] = useState("suivi");
  const [ouvert, setOuvert] = useState(null);
  const [filtre, setFiltre] = useState({ statut: "ouverts", source: "", texte: "" });
  const auj = aujourdhuiIsrael();
  const prospects = liste || [];
  const visibles = useMemo(() => filtrerParAuteur(filtrerProspects(prospects, filtre), auteur), [prospects, filtre, auteur]);
  if (liste === null) return <p className="tb-note">Chargement…</p>;
  if (ouvert) return <FicheProspect key={ouvert.id} initial={ouvert} categories={categories} dossiers={dossiers} auj={auj} onFermer={() => setOuvert(null)} moi={moi} tous={prospects} ecriture={!!droits.prospectionEcriture} admin={admin} />;
  const relances = relancesAFaire(prospects, auj);
  const rdvs = rdvAVenir(prospects, auj);
  const nouveau = () => setOuvert(normaliserProspect({ ...prospectVide(), id: nouvelIdProspect() }));
  return (
    <section>
      <div className="pp-bloc">
        <p className="tb-note">{admin ? "🎯 Toi, et les membres de l'équipe à qui tu as donné ce droit (Équipe › fiche du membre)." : "🎯 Prospection partagée avec Rebecca : vous voyez les mêmes prospects, pour ne jamais démarcher deux fois la même personne."}</p>
        {erreur && <p className="tb-note" role="alert">Lecture impossible : vérifie que les règles Firebase v43 sont bien publiées.</p>}
        <div className="ts-onglets">
          {[["suivi", "Suivi"], ["inscrits", "🆓 Inscrits gratuits"], ["stats", "📊 Statistiques"]].map(([v, l]) => (
            <button key={v} type="button" className={vue === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setVue(v)}>{l}</button>
          ))}
        </div>
      </div>
      {vue === "stats" && <Statistiques prospects={prospects} auj={auj} />}
      {vue === "inscrits" && <InscritsGratuits dossiers={dossiers || []} prospects={prospects} categories={categories} onOuvrir={setOuvert} moi={moi} ecriture={!!droits.prospectionEcriture} />}
      {vue === "suivi" && (
        <>
          {relances.length > 0 && (
            <div className="pp-bloc">
              <h3>🔔 Relances à faire</h3>
              {relances.map(({ p, r }) => (
                <div key={p.id} className="tb-actions" style={{ alignItems: "center" }}>
                  <button type="button" className="bouton-secondaire" onClick={() => setOuvert(p)}>{p.nom || p.contact} · relance {r.rang} {r.enRetard ? `(en retard, ${fr(r.date)})` : "(aujourd'hui)"}</button>
                  {p.telephone && <a className="bouton-secondaire" href={lienWhatsApp(p.telephone, messageRelance(p, r.rang))} target="_blank" rel="noopener noreferrer">💬</a>}
                </div>
              ))}
            </div>
          )}
          {rdvs.length > 0 && (
            <div className="pp-bloc">
              <h3>📅 Rendez-vous à venir</h3>
              {rdvs.map((p) => <p key={p.id} className="tb-note"><b>{fr(p.rdv.date)}{p.rdv.heure ? ` à ${p.rdv.heure}` : ""}</b> · {p.nom || p.contact}{p.rdv.lieu ? ` · ${p.rdv.lieu}` : ""}</p>)}
            </div>
          )}
          <div className="pp-bloc">
            {droits.prospectionEcriture && <button type="button" className="pp-bouton" onClick={nouveau}>+ Nouveau prospect</button>}
            <Champ label="Démarché par">
              <select value={auteur} onChange={(x) => setAuteur(x.target.value)}>
                <option value="">Tout le monde</option>
                <option value={moi.id}>Moi</option>
                {!admin && <option value="rebecca">Rebecca</option>}
                {admin && [...new Set(prospects.filter((x) => x.par && x.par !== "rebecca").map((x) => x.par + "|" + x.parNom))].map((k) => <option key={k} value={k.split("|")[0]}>{k.split("|")[1]}</option>)}
              </select>
            </Champ>
            <Champ label="Afficher">
              <select value={filtre.statut} onChange={(x) => setFiltre({ ...filtre, statut: x.target.value })}>
                <option value="ouverts">En cours</option>
                <option value="">Tous ({prospects.length})</option>
                {STATUTS_PROSPECT.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
              </select>
            </Champ>
            <Champ label="Origine">
              <select value={filtre.source} onChange={(x) => setFiltre({ ...filtre, source: x.target.value })}>
                <option value="">Toutes</option>
                {SOURCES_PROSPECT.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
              </select>
            </Champ>
            <Champ label="Rechercher"><input value={filtre.texte} onChange={(x) => setFiltre({ ...filtre, texte: x.target.value })} placeholder="nom, téléphone, ville…" /></Champ>
            {!visibles.length && <p className="tb-note">Aucun prospect ici pour l'instant.</p>}
            {visibles.map((p) => {
              const r = prochaineRelance(p, auj);
              return (
                <button key={p.id} type="button" className="bouton-secondaire" style={{ display: "block", width: "100%", textAlign: "left", margin: "6px 0" }} onClick={() => setOuvert(p)}>
                  <b>{p.nom || p.contact}</b>{p.contact && p.nom ? ` · ${p.contact}` : ""}
                  <br />
                  <small>{libelleStatutProspect(p.statut)} · {p.parNom || "Rebecca"} · {libelleSource(p.source)}{p.formuleProposee ? ` · ${libelleFormule(p.formuleProposee)}` : ""}{p.ville ? ` · ${p.ville}` : ""}{r ? ` · 🔔 ${r.aFaire ? (r.enRetard ? "relance en retard" : "relance aujourd'hui") : `relance le ${fr(r.date)}`}` : ""}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
