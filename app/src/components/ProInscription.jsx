import { useState } from "react";
import { INTERETS_PRO, CONDITIONS_ANNUAIRE, FORMULES_PRO, LANGUES, categoriesVisibles, erreursInscription, inscriptionVide, messageInscriptionWhatsApp } from "../pricing/pros.js";
import { LANGUES_SITE, langueDepart, memoriserLangue, nomMetier, sens, traduction } from "../pricing/prosTextes.js";
import { lienWhatsApp } from "../pricing/navigation.js";
import { lireCodeAdresse, normaliserCode, codeValide } from "../pricing/club.js";
import { WHATSAPP } from "../contact.js";
import { envoyerCandidature, useCategoriesPros } from "../prosBase.js";
import { useHebreuPros } from "../prosBase.js";
import "../partenariat.css";

// « VOUS ÊTES PROFESSIONNEL EN ISRAËL ? » (25 nov. 2026) - #/pro, en français et en hébreu (RTL)
// Page de recrutement + inscription. Aucune promesse de clients ni de revenus. Le dossier est « soumis » : il n'est
// JAMAIS publié sans la décision de Rebecca. Si l'enregistrement en ligne échoue, le dossier complet part à Rebecca
// par WhatsApp (toujours en français, pour elle) : rien n'est perdu.

// champs repliés dans l'étape 2 (facultative) : on la déplie si l'un d'eux est en erreur
const ETAPE2 = ["metier", "prestations", "tarifs", "zone", "horaires", "telephone", "email", "osek", "instagram", "facebook", "tiktok", "siteWeb", "parrain"];

function Champ({ label, k, f, setF, e, type = "text", aide, multi, requis }) {
  return (
    <label className="champ">
      <span>{label}{requis ? " *" : ""}</span>
      {multi ? <textarea rows={4} value={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.value })} /> : <input type={type} value={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.value })} />}
      {aide && <span className="aide">{aide}</span>}
      {e[k] && <span className="erreur" role="alert">{e[k]}</span>}
    </label>
  );
}

export default function ProInscription({ onAccueil }) {
  const categories = useCategoriesPros();
  const cats = categoriesVisibles(categories || []);
  const [langue, setLangue] = useState(langueDepart);
  const hebreu = useHebreuPros(); // 26 nov. 2026 : hébreu caché tant que Rebecca ne l'active pas
  const langueVue = hebreu ? langue : "fr";
  const t = traduction(langueVue);
  // Club Partenaires (3 déc. 2026) : code du parrain repris du lien (#/pro?parrain=RS…), modifiable
  const [f, setF] = useState(() => ({ ...inscriptionVide(), parrain: typeof window !== "undefined" ? lireCodeAdresse(window.location.hash, window.location.search) : "" }));
  const [eBrut, setE] = useState({});
  const [etat, setEtat] = useState({ fait: false, lien: "", enCours: false });
  const [plus, setPlus] = useState(false); // étape 2 (facultative) dépliée ou non
  // erreurs (écrites en français dans la logique) traduites à l'affichage
  const e = Object.fromEntries(Object.entries(eBrut).map(([k, v]) => [k, (t.erreurs && t.erreurs[v]) || v]));
  const conditions = t.conditions || CONDITIONS_ANNUAIRE;
  // noms des champs à corriger, rappelés juste au-dessus du bouton (le message était seul, tout en bas)
  const NOMS = { nomCommercial: t.nomCommercial, prenom: t.prenom, categorie: t.metier, description: t.presentation, villes: t.villes, whatsapp: t.whatsapp, email: t.email, osek: t.osek, independant: "✔", conditions: "✔" };
  const manquants = [...new Set(Object.keys(eBrut).filter((k) => NOMS[k] && NOMS[k] !== "✔").map((k) => NOMS[k]))];
  const formule = (v) => (t.formules && t.formules[v]) || [FORMULES_PRO.find((x) => x.v === v).l, FORMULES_PRO.find((x) => x.v === v).detail];
  const changerLangue = (l) => {
    setLangue(l);
    memoriserLangue(l);
  };
  const envoyer = async () => {
    const err = erreursInscription(f);
    setE(err);
    if (Object.keys(err).length) {
      // une erreur dans l'étape 2 (e-mail, osek, téléphone) : on la déplie ; puis on remonte au premier champ signalé
      if (Object.keys(err).some((k) => ETAPE2.includes(k))) setPlus(true);
      setTimeout(() => { try { const x = document.querySelector(".pp-inscription .erreur"); if (x) x.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* rien */ } }, 60);
      return;
    }
    setEtat({ fait: false, lien: "", enCours: true });
    const lien = lienWhatsApp(WHATSAPP, messageInscriptionWhatsApp(f, categories || []));
    try {
      await envoyerCandidature(f);
      setEtat({ fait: true, lien, enLigne: true, enCours: false });
    } catch {
      // enregistrement en ligne impossible : le dossier part par WhatsApp
      setEtat({ fait: true, lien, enLigne: false, enCours: false });
    }
  };
  const choixLangue = (
    <div className="tb-actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
      {onAccueil ? <button type="button" className="tdb-retour" onClick={onAccueil}>{t.accueil}</button> : <span />}
      <span className="tb-actions">
        {(hebreu ? LANGUES_SITE : []).map((l) => <button key={l.v} type="button" className={langueVue === l.v ? "pp-bouton" : "bouton-secondaire"} onClick={() => changerLangue(l.v)}>{l.l}</button>)}
      </span>
    </div>
  );
  if (etat.fait)
    return (
      <section className="pp-bloc" dir={sens(langueVue)} lang={langueVue}>
        <h2>{t.merci}</h2>
        <p>{etat.enLigne ? t.merciEnLigne : t.merciWhatsApp}</p>
        <div className="tb-actions">
          <a className="pp-bouton" href={etat.lien} target="_blank" rel="noopener noreferrer">{etat.enLigne ? t.envoyerJustifs : t.envoyerDossier}</a>
          {onAccueil && <button type="button" className="bouton-secondaire" onClick={onAccueil}>{t.accueilBouton}</button>}
        </div>
      </section>
    );
  const cocher = (k) => setF({ ...f, [k]: !f[k] });
  return (
    <section className="pp-inscription" dir={sens(langueVue)} lang={langueVue}>
      <div className="pp-bloc">
        {choixLangue}
        <h2>{t.insTitre}</h2>
        <p>{t.insIntro}</p>
        <div className="pp-formules">
          {FORMULES_PRO.map((x) => (
            <div key={x.v} className="pp-formule">
              <strong>{formule(x.v)[0]}</strong>
              <p style={{ margin: "6px 0 0" }}>{formule(x.v)[1]}{x.v === "referencement" ? "" : t.surDevisFormule}</p>
            </div>
          ))}
        </div>
        <p className="tb-note">{t.insNote}</p>
      </div>
      <div className="pp-bloc">
        <h3>{t.insVotre}</h3>
        {/* 7 déc. 2026 (24 visites, 0 inscription) : ÉTAPE 1 = l'essentiel seulement ; le reste est replié en étape 2 facultative. */}
        <p className="tb-note" style={{ marginTop: 0 }}>{langueVue === "he" ? "שלב 1 מתוך 2 : רק החיוני (כדקה אחת)." : "Étape 1 sur 2 : l'essentiel seulement (environ 1 minute)."}</p>
        <Champ label={t.nomCommercial} k="nomCommercial" f={f} setF={setF} e={e} requis />
        <Champ label={t.prenom} k="prenom" f={f} setF={setF} e={e} requis />
        <Champ label={t.nom} k="nom" f={f} setF={setF} e={e} requis />
        <label className="champ">
          <span>{t.metier} *</span>
          <select value={f.categorie} onChange={(x) => setF({ ...f, categorie: x.target.value })}>
            <option value="">{t.choisir}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.icone} {nomMetier(c, langueVue)}</option>)}
          </select>
          {e.categorie && <span className="erreur" role="alert">{e.categorie}</span>}
        </label>
        <Champ label={t.presentation} k="description" f={f} setF={setF} e={e} multi requis />
        <Champ label={t.villes} k="villes" f={f} setF={setF} e={e} aide={t.aideVilles} requis />
        <Champ label={t.whatsapp} k="whatsapp" f={f} setF={setF} e={e} type="tel" requis />
        <label className="case"><input type="checkbox" checked={f.whatsappPublic} onChange={() => cocher("whatsappPublic")} /><span>{t.afficherNumero}</span></label>
        <fieldset className="champ">
          <legend>{t.formuleSouhaitee}</legend>
          {FORMULES_PRO.map((x) => (
            <label key={x.v} className="case"><input type="radio" checked={f.formule === x.v} onChange={() => setF({ ...f, formule: x.v })} /><span>{formule(x.v)[0]}</span></label>
          ))}
        </fieldset>
        <details className="champ pp-etape2" open={plus} onToggle={(x) => setPlus(x.currentTarget.open)}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>{langueVue === "he" ? "שלב 2 (לא חובה) : להשלים את הכרטיס" : "Étape 2 (facultatif) : compléter ma fiche"}</summary>
          <p className="tb-note">{langueVue === "he" ? "אפשר לדלג : רבקה תשלים איתכם את השאר לפני הפרסום." : "Vous pouvez passer cette étape : Rebecca complète le reste avec vous avant la publication."}</p>
          <Champ label={t.specialite} k="metier" f={f} setF={setF} e={e} aide={t.exSpecialite} />
          <Champ label={t.prestationsProposees} k="prestations" f={f} setF={setF} e={e} multi />
          <Champ label={t.tarifsIndicatifs} k="tarifs" f={f} setF={setF} e={e} aide={t.aideTarifs} />
          <Champ label={t.zone} k="zone" f={f} setF={setF} e={e} aide={t.aideZone} />
          <fieldset className="champ">
            <legend>{t.langues}</legend>
            <div className="pp-deux-colonnes">
            {LANGUES.map((l) => (
              <label key={l} className="case">
                <input type="checkbox" checked={f.langues.includes(l)} onChange={() => setF({ ...f, langues: f.langues.includes(l) ? f.langues.filter((x) => x !== l) : [...f.langues, l] })} />
                <span>{(t.nomsLangues && t.nomsLangues[l]) || l}</span>
              </label>
            ))}
            </div>
          </fieldset>
          <Champ label={t.horaires} k="horaires" f={f} setF={setF} e={e} />
          <Champ label={t.telephone} k="telephone" f={f} setF={setF} e={e} type="tel" />
          <Champ label={t.email} k="email" f={f} setF={setF} e={e} type="email" />
          <Champ label={`${t.osek} ${t.message.includes("לא חובה") ? "(לא חובה)" : "(facultatif)"}`} k="osek" f={f} setF={setF} e={e} aide="Facultatif. Demandé seulement pour le badge « Partenaire vérifié »." />
          <Champ label={t.instagram} k="instagram" f={f} setF={setF} e={e} aide="@compte" />
          <Champ label={t.facebook} k="facebook" f={f} setF={setF} e={e} />
          <Champ label={t.tiktok} k="tiktok" f={f} setF={setF} e={e} />
          <Champ label={t.siteWeb} k="siteWeb" f={f} setF={setF} e={e} aide="https://…" />
          <p className="tb-note">📸 {t.logoPhotos}</p>
          <fieldset className="champ">
            <legend>Plus tard, qu'est-ce qui pourrait vous intéresser ? (facultatif)</legend>
            {INTERETS_PRO.map((x) => (
              <label key={x.v} className="case"><input type="checkbox" checked={(f.interets || []).includes(x.v)} onChange={() => setF({ ...f, interets: (f.interets || []).includes(x.v) ? f.interets.filter((y) => y !== x.v) : [...(f.interets || []), x.v] })} /><span>{x.l}</span></label>
            ))}
          </fieldset>
          <label className="champ">
            <span>{langueVue === "he" ? "קוד המלצה של שותף (לא חובה)" : "Code de parrainage d'un partenaire (facultatif)"}</span>
            <input value={f.parrain} maxLength={12} autoCapitalize="characters" placeholder="RS…" onChange={(x) => setF({ ...f, parrain: normaliserCode(x.target.value) })} />
            {f.parrain && !codeValide(f.parrain) && <span className="aide">Code incomplet : il commence par RS et compte 8 caractères.</span>}
            {f.parrain && codeValide(f.parrain) && <span className="aide">✓ Recommandé par un partenaire du Club Rebecca Services.</span>}
          </label>
        </details>
        <details className="champ">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>{t.lireConditions} ({conditions.length})</summary>
          <ul className="tb-note">{conditions.map((c) => <li key={c}>{c}</li>)}</ul>
        </details>
        <label className="case"><input type="checkbox" checked={f.independant} onChange={() => cocher("independant")} /><span>{t.jeSuisIndependant} *</span></label>
        {e.independant && <span className="erreur" role="alert">{e.independant}</span>}
        <label className="case"><input type="checkbox" checked={f.conditions} onChange={() => cocher("conditions")} /><span>{t.jAccepte} *</span></label>
        {e.conditions && <span className="erreur" role="alert">{e.conditions}</span>}
        {Object.keys(e).length > 0 && <p className="erreur" role="alert">{t.verifiez}{manquants.length ? ` (${manquants.join(", ")})` : ""}</p>}
        <button type="button" className="pp-bouton pp-large" disabled={etat.enCours} onClick={envoyer}>{etat.enCours ? t.envoi : t.envoyerInscription}</button>
      </div>
    </section>
  );
}
