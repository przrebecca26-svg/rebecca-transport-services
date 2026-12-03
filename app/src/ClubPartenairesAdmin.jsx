import { useEffect, useMemo, useState } from "react";
import {
  FORMULES_PAYANTES_CLUB, NOMS_FORMULES_CLUB, OBJETS_CREDIT, STATUTS_RECOMPENSE, activerMiseEnAvant, analyserClub, annulerRecompense,
  codeParrainage, lienParrainage, messagePartageClub, messageRecompense, presentationClub, resumePro, utiliserCredit, validerRecompense, validerReglagesClub,
} from "./pricing/club.js";
import { enregistrerReglagesClub, modifierRegistreClub, synchroniserEspacesClub, useRegistreClub, useReglagesClub } from "./clubBase.js";
import { aujourdhuiIsrael, modifierDossier } from "./prosBase.js";
import { lienWhatsApp } from "./pricing/navigation.js";

// CLUB PARTENAIRES (admin) - 3 déc. 2026, décision de Rebecca (17 h 48). Réglages du programme, récompenses à valider,
// parrains et filleuls, crédits, mises en avant, alertes (autoparrainage, doublons), présentation commerciale.
// Rien n'est attribué sans le bouton « Valider » de Rebecca.
const dateFr = (d) => (d ? d.split("-").reverse().join("/") : "");
const PASTILLE = { en_attente: "🕓", validee: "✅", utilisee: "☑️", annulee: "✖️", expiree: "⌛" };

function Reglages({ reglages }) {
  const [f, setF] = useState(() => ({ ...reglages, recompenses: { ...reglages.recompenses }, conditionsTexte: reglages.conditions.join("\n") }));
  const [info, setInfo] = useState("");
  const sauver = async () => {
    const v = validerReglagesClub(f);
    if (v.erreur) return setInfo(v.erreur);
    try {
      await enregistrerReglagesClub(v.reglages);
      setInfo("✓ Réglages enregistrés.");
    } catch {
      setInfo("Enregistrement impossible. Vérifie la connexion.");
    }
    return undefined;
  };
  return (
    <details className="pp-bloc">
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>⚙️ Réglages du programme</summary>
      <label className="case"><input type="checkbox" checked={f.actif} onChange={() => setF({ ...f, actif: !f.actif })} /><span>Programme actif (décoché : plus aucune nouvelle récompense détectée ; celles déjà validées restent acquises)</span></label>
      <div className="tb-actions">
        <label className="champ"><span>Pros référencés et validés</span><input inputMode="numeric" value={f.palierNombre} onChange={(e) => setF({ ...f, palierNombre: e.target.value })} /></label>
        <label className="champ"><span>= jours de mise en avant</span><input inputMode="numeric" value={f.palierJours} onChange={(e) => setF({ ...f, palierJours: e.target.value })} /></label>
      </div>
      <div className="tb-actions">
        {FORMULES_PAYANTES_CLUB.map((k) => (
          <label key={k} className="champ"><span>Crédit {NOMS_FORMULES_CLUB[k]} (₪)</span><input inputMode="numeric" value={f.recompenses[k]} onChange={(e) => setF({ ...f, recompenses: { ...f.recompenses, [k]: e.target.value } })} /></label>
        ))}
      </div>
      <label className="champ"><span>Validité d'une récompense validée (mois)</span><input inputMode="numeric" value={f.validiteMois} onChange={(e) => setF({ ...f, validiteMois: e.target.value })} /></label>
      <label className="champ"><span>Conditions (une par ligne) : affichées aux pros et dans la présentation</span><textarea rows={8} value={f.conditionsTexte} onChange={(e) => setF({ ...f, conditionsTexte: e.target.value })} /></label>
      <button type="button" className="pp-bouton" onClick={sauver}>Enregistrer les réglages</button>
      {info && <p className="tb-note" role="status">{info}</p>}
    </details>
  );
}

function CarteRecompense({ r, dossiers, categories, reglages, onFait }) {
  const [motif, setMotif] = useState("");
  const [du, setDu] = useState(aujourdhuiIsrael());
  const [info, setInfo] = useState("");
  const auj = aujourdhuiIsrael();
  const parrain = dossiers.find((d) => d.id === r.parrainId);
  const tel = parrain ? parrain.whatsapp || parrain.telephone : "";
  const agir = async (f) => {
    setInfo("…");
    try {
      const res = await modifierRegistreClub(f);
      if (res.au && parrain) await modifierDossier(parrain.id, { miseEnAvantJusqua: res.au }, `Club Partenaires : mise en avant jusqu'au ${res.au.split("-").reverse().join("/")}`, categories);
      setInfo("✓ Fait.");
      onFait();
    } catch (e) {
      setInfo(e && e.message ? e.message : "Impossible pour l'instant.");
    }
  };
  return (
    <div className="pp-bloc" style={{ margin: "6px 0" }}>
      <p><b>{PASTILLE[r.statut]} {STATUTS_RECOMPENSE[r.statut]}</b> · {parrain ? parrain.nomCommercial : r.parrainId}</p>
      <p className="tb-note">{r.libelle}{r.valideeLe ? ` · validée le ${dateFr(r.valideeLe)}` : ""}{r.expireLe ? ` · jusqu'au ${dateFr(r.expireLe)}` : ""}{r.type === "credit" && r.reste != null && r.statut === "validee" ? ` · reste ${r.reste} ₪` : ""}{r.activeeDu ? ` · mise en avant du ${dateFr(r.activeeDu)} au ${dateFr(r.activeeAu)}` : ""}{r.motif ? ` · motif : ${r.motif}` : ""}{r.attente ? ` · ${r.attente}` : ""}{r.detectee === false ? " · ⚠️ condition plus remplie (filleul retiré ou formule changée) : à vérifier" : ""}</p>
      <div className="tb-actions">
        {r.statut === "en_attente" && <button type="button" className="pp-bouton" disabled={!r.pret} onClick={() => agir((g) => validerRecompense(g, r, reglages, auj))}>✓ Valider</button>}
        {r.type === "miseEnAvant" && r.statut === "validee" && (
          <>
            <input type="date" value={du} onChange={(e) => setDu(e.target.value)} aria-label="Premier jour de la mise en avant" />
            <button type="button" className="pp-bouton" onClick={() => agir((g) => activerMiseEnAvant(g, r, du, auj))}>⭐ Activer la mise en avant</button>
          </>
        )}
        {["en_attente", "validee"].includes(r.statut) && (
          <>
            <input value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Motif d'annulation" aria-label="Motif d'annulation" />
            <button type="button" className="bouton-secondaire" onClick={() => agir((g) => annulerRecompense(g, r, motif, auj))}>Annuler</button>
          </>
        )}
        {["validee", "utilisee"].includes(r.statut) && tel && <a className="bouton-secondaire" href={lienWhatsApp(tel, messageRecompense(parrain.prenom || parrain.nomCommercial, r))} target="_blank" rel="noopener noreferrer">💬 Prévenir</a>}
      </div>
      {info && <p className="tb-note" role="status">{info}</p>}
    </div>
  );
}

function Parrain({ p, analyse, solde, onFait }) {
  const [montant, setMontant] = useState("");
  const [objet, setObjet] = useState(OBJETS_CREDIT[0]);
  const [info, setInfo] = useState("");
  const auj = aujourdhuiIsrael();
  const d = p.dossier;
  const utiliser = async () => {
    try {
      await modifierRegistreClub((g) => utiliserCredit(g, d.id, montant, objet, auj, solde));
      setMontant("");
      setInfo("✓ Crédit utilisé.");
      onFait();
    } catch (e) {
      setInfo(e && e.message ? e.message : "Impossible pour l'instant.");
    }
  };
  return (
    <details className="pp-bloc" style={{ margin: "6px 0" }}>
      <summary style={{ cursor: "pointer" }}><b>{d.nomCommercial}</b> · {p.filleuls.length} filleul(s) · solde {solde} ₪</summary>
      <p className="tb-note">Code <b>{p.code}</b> · {lienParrainage(p.code)}</p>
      <ul className="tb-note">{p.filleuls.map(({ dossier: f, refus }) => <li key={f.id}>{f.nomCommercial} · {f.statut}{f.formule !== "referencement" ? ` · ${NOMS_FORMULES_CLUB[f.formule] || f.formule}` : ""}{refus ? ` · ⛔ ${refus}` : ""}</li>)}</ul>
      {solde > 0 && (
        <div className="tb-actions" style={{ alignItems: "flex-end" }}>
          <label className="champ"><span>Utiliser du crédit (₪)</span><input inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} /></label>
          <label className="champ"><span>Sur</span><select value={objet} onChange={(e) => setObjet(e.target.value)}>{OBJETS_CREDIT.map((o) => <option key={o}>{o}</option>)}</select></label>
          <button type="button" className="pp-bouton" onClick={utiliser}>Enregistrer</button>
        </div>
      )}
      {info && <p className="tb-note" role="status">{info}</p>}
      {analyse.registre.journal.filter((j) => j.parrainId === d.id).slice(-8).reverse().map((j, i) => <p key={i} className="tb-note">{dateFr(j.date)} · {j.texte}</p>)}
    </details>
  );
}

export default function ClubPartenairesAdmin({ dossiers, comptes, categories }) {
  const reglages = useReglagesClub();
  const registre = useRegistreClub(true);
  const [sync, setSync] = useState("");
  const [tick, setTick] = useState(0);
  const auj = aujourdhuiIsrael();
  const analyse = useMemo(() => (reglages && registre ? analyserClub(dossiers || [], reglages, registre, auj) : null), [dossiers, reglages, registre, auj]);
  // Les tableaux de bord des pros (dans leur espace) sont remis à jour à l'ouverture et après chaque action
  useEffect(() => {
    if (!analyse) return;
    const resumes = Object.fromEntries((comptes || []).map((c) => [c.proId, resumePro(analyse, c.proId, auj)]));
    synchroniserEspacesClub(comptes, resumes).then((n) => setSync(n ? `${n} espace(s) pro mis à jour.` : "")).catch(() => setSync("Espaces pros non mis à jour (connexion)."));
  }, [analyse, comptes, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reglages || !registre || !analyse) return <p className="tb-note">Chargement…</p>;
  const aValider = analyse.recompenses.filter((r) => r.statut === "en_attente");
  const autres = analyse.recompenses.filter((r) => r.statut !== "en_attente").sort((a, b) => (b.valideeLe || b.annuleeLe || "").localeCompare(a.valideeLe || a.annuleeLe || ""));
  const pres = presentationClub(reglages);
  const textePres = `${pres.titre}\n${pres.accroche}\n\n${pres.points.map((x) => "• " + x).join("\n")}\n\n${pres.validite}\nConditions : ${pres.conditions.join(" ")}`;
  const fait = () => setTick((x) => x + 1);
  return (
    <section>
      <div className="pp-bloc">
        <h3>🤝 Club Partenaires Rebecca Services</h3>
        <p className="tb-note">{reglages.actif ? "Programme actif." : "⏸ Programme en pause : aucune nouvelle récompense n'est détectée."} Adhésion gratuite. Chaque pro a son code et son lien (dans son espace pro, onglet « Club »). Une récompense n'est jamais attribuée sans ta validation ; un crédit de formule payante ne se valide qu'après encaissement (paiement noté dans l'abonnement du filleul).</p>
        {sync && <p className="tb-note" role="status">{sync}</p>}
      </div>
      <Reglages key={JSON.stringify(reglages)} reglages={reglages} />
      <div className="pp-bloc">
        <h3>🕓 À valider ({aValider.length})</h3>
        {!aValider.length && <p className="tb-note">Rien à valider pour l'instant.</p>}
        {aValider.map((r) => <CarteRecompense key={r.id} r={r} dossiers={dossiers} categories={categories} reglages={reglages} onFait={fait} />)}
      </div>
      {analyse.alertes.length > 0 && (
        <div className="pp-bloc">
          <h3>⚠️ Parrainages non retenus ({analyse.alertes.length})</h3>
          {analyse.alertes.map((a, i) => <p key={i} className="tb-note">{a.nom || a.filleulId} · code {a.code} · {a.motif}</p>)}
        </div>
      )}
      <div className="pp-bloc">
        <h3>👥 Parrains ({analyse.parrains.size})</h3>
        {!analyse.parrains.size && <p className="tb-note">Aucun parrainage enregistré pour l'instant. Un filleul compte quand il s'inscrit avec un code (ou quand tu écris le code dans son dossier, champ « Parrain »).</p>}
        {[...analyse.parrains.values()].map((p) => <Parrain key={p.dossier.id} p={p} analyse={analyse} solde={analyse.soldes[p.dossier.id] || 0} onFait={fait} />)}
      </div>
      {autres.length > 0 && (
        <details className="pp-bloc">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>📜 Historique des récompenses ({autres.length})</summary>
          {autres.map((r) => <CarteRecompense key={r.id} r={r} dossiers={dossiers} categories={categories} reglages={reglages} onFait={fait} />)}
        </details>
      )}
      <details className="pp-bloc">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>📣 Présentation du Club (supports commerciaux)</summary>
        <p><b>{pres.titre}</b></p>
        <p>{pres.accroche}</p>
        <ul>{pres.points.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="tb-note">{pres.validite}</p>
        <div className="tb-actions">
          <button type="button" className="bouton-secondaire" onClick={() => navigator.clipboard && navigator.clipboard.writeText(textePres).catch(() => {})}>📋 Copier</button>
          <a className="bouton-secondaire" href={`https://wa.me/?text=${encodeURIComponent(textePres)}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
        </div>
        <p className="tb-note">Aussi dans Mes supports commerciaux › textes (« Club Partenaires »).</p>
      </details>
      <p className="tb-note">Code d'un pro sans dossier ouvert : {dossiers && dossiers[0] ? `ex. ${dossiers[0].nomCommercial} = ${codeParrainage(dossiers[0].id)}` : "—"} · message de partage type : « {messagePartageClub("", "RSXXXXXX").slice(0, 90)}… »</p>
    </section>
  );
}
