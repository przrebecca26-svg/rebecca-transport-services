import { Fragment, useEffect, useMemo, useState } from "react";
import { categoriesVisibles, libelleFormule, lienContactPro, lieuFiche, nomCategorie, rechercherPros, traductionDe, villesDesFiches } from "../pricing/pros.js";
import { fermetureEnCours } from "../pricing/assistance.js";
import { compterEvenement } from "../statsBase.js";
import { compterPro, demanderRdvPro, useAgendaPro, useAnnuairePros, useCategoriesPros, useCellulesPro, useImagesPro } from "../prosBase.js";
import { useHebreuPros } from "../prosBase.js";
import { useAccueilV2 } from "../accueilV2Base.js";
import { prestationDeFiche } from "../pricing/recherche.js";
import "./fiche-pro-annuaire.css";
import "../partenariat.css";
import { ajouterJoursDate, creneauxLibres, erreursDemandeClient } from "../pricing/prosAgenda.js";
import { LANGUES_SITE, erreursTraduites, langueDepart, locale, memoriserLangue, nomMetier, sens, traduction } from "../pricing/prosTextes.js";

// ANNUAIRE DES PROFESSIONNELS PARTENAIRES (25 nov. 2026) - #/pros et #/pros/ID
// Page cachée du public jusqu'à l'accord de Rebecca (Réglages -> Pages du site). Rebecca la voit en aperçu dans son
// espace (Professionnels -> Aperçu). Mention « Prestataire indépendant » sur chaque fiche ; aucune demande envoyée
// pendant Chabbat et les fêtes ; Rebecca Services ne réalise pas ces prestations et n'en encaisse pas le prix.
// Logos des activités de Rebecca (ses vraies images) quand la fiche n'a pas encore de logo
const LOGOS_RS = { nails: "/brand/logo-nails-prestige.png", hair: "/brand/logo-prestige-hair.png", regenx: "/brand/logo-regenx.png", slim: "/brand/logo-prestige-slim-lift.png", epoxy: "/brand/logo-epoxy.png", digital: "/brand/logo-digital-applications.png", transport: "/brand/logo-rebecca-services.png", coursier: "/brand/logo-rebecca-services.png" };
const idDansLien = (h) => (/^#\/pros\/([A-Za-z0-9_-]{2,30})$/.exec(h || "") || [])[1] || "";

// 25 nov. 2026, 20h23 (Rebecca) : pas de blocage Chabbat pour les pros (seul l'agenda de Rebecca Services est fermé)
function Contact({ fiche, onClic, onRdv, t }) {
  const c = lienContactPro(fiche, null, { texte: t.msgContact(fiche.nomCommercial) });
  const r = lienContactPro(fiche, null, { rdv: true, texte: t.msgRdv(fiche.nomCommercial) });
  if (!c.lien) return <p className="tb-note" role="status">{t.pasDeNumero}</p>;
  return (
    <div className="fp-actions">
      <a className="fp-bouton fp-bouton-plein" href={c.lien} target="_blank" rel="noopener noreferrer" onClick={onClic}>{t.contacter}</a>
      <a className="fp-bouton fp-bouton-contour" href={r.lien} target="_blank" rel="noopener noreferrer" onClick={onRdv}>{t.demanderRdv}</a>
    </div>
  );
}

// Réservation en ligne (agenda Business ou Pack Pro) : la cliente DEMANDE, le professionnel confirme par WhatsApp.
// Jamais deux fois le même créneau. Chabbat et fêtes : seulement si le pro a choisi de fermer.
function ReserverPro({ f, apercu, t, langue }) {
  const agenda = useAgendaPro(f.id);
  const [ouvert, setOuvert] = useState(false);
  const [form, setForm] = useState({ prestation: "", date: "", heure: "", nom: "", telephone: "", note: "" });
  const [e, setE] = useState({});
  const [etat, setEtat] = useState("");
  const cellules = useCellulesPro(ouvert ? f.id : "", form.date);
  if (!agenda || !agenda.actif || !agenda.enLigne) return null;
  const prestations = agenda.prestations.filter((p) => p.enLigne);
  if (!prestations.length) return null;
  const p = prestations.find((x) => x.nom === form.prestation);
  const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
  const jours = Array.from({ length: Math.min(agenda.joursMax, 30) }, (_, i) => ajouterJoursDate(auj, i));
  const heures = p && form.date && cellules ? creneauxLibres(agenda, form.date, p.duree, { cellules, enLigne: true }) : [];
  // le pro qui a choisi de fermer pendant Chabbat et les fêtes : aucune demande envoyée à ce moment-là
  const ferme = agenda.fermeChabbat ? fermetureEnCours() : null;
  const envoyer = async () => {
    const err = erreursTraduites(erreursDemandeClient(form), t);
    setE(err);
    if (Object.keys(err).length || !p) return;
    if (ferme) return setEtat(t.ferme(ferme.label));
    if (apercu) return setEtat(t.apercu);
    setEtat("envoi");
    try {
      await demanderRdvPro(f.id, form, p, agenda);
      setEtat("ok");
    } catch (x) {
      setEtat(x && x.message === "pris" ? t.pris : t.impossible);
      setForm({ ...form, heure: "" });
    }
    return undefined;
  };
  if (etat === "ok") return <p className="tb-note" role="status">{t.envoye(f.nomCommercial)}</p>;
  if (!ouvert) return <button type="button" className="bouton-secondaire" onClick={() => setOuvert(true)}>{t.reserver}</button>;
  return (
    <div className="pp-bloc" style={{ padding: 10 }}>
      <label className="champ"><span>{t.prestation}</span>
        <select value={form.prestation} onChange={(x) => setForm({ ...form, prestation: x.target.value, heure: "" })}>
          <option value="">Choisir…</option>
          {prestations.map((x) => <option key={x.id} value={x.nom}>{x.nom} · {x.duree} min{x.prix ? ` · ${x.prix}` : ""}</option>)}
        </select>
        {e.prestation && <span className="erreur">{e.prestation}</span>}
      </label>
      <label className="champ"><span>{t.jour}</span>
        <select value={form.date} onChange={(x) => setForm({ ...form, date: x.target.value, heure: "" })}>
          <option value="">Choisir…</option>
          {jours.map((d) => <option key={d} value={d}>{new Date(`${d}T12:00:00Z`).toLocaleDateString(locale(langue), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</option>)}
        </select>
      </label>
      {p && form.date && (
        <div className="champ">
          <span>{t.heure}</span>
          {!cellules ? <span className="aide">{t.chargement}</span> : heures.length ? (
            <div className="tb-actions">{heures.map((h) => <button key={h} type="button" className={form.heure === h ? "pp-bouton" : "bouton-secondaire"} onClick={() => setForm({ ...form, heure: h })}>{h.replace(":", "h")}</button>)}</div>
          ) : <span className="aide">{t.aucunCreneau}</span>}
          {e.heure && <span className="erreur">{e.heure}</span>}
        </div>
      )}
      <label className="champ"><span>{t.votreNom}</span><input value={form.nom} onChange={(x) => setForm({ ...form, nom: x.target.value })} />{e.nom && <span className="erreur">{e.nom}</span>}</label>
      <label className="champ"><span>{t.votreTel}</span><input type="tel" value={form.telephone} onChange={(x) => setForm({ ...form, telephone: x.target.value })} />{e.telephone && <span className="erreur">{e.telephone}</span>}</label>
      <label className="champ"><span>{t.message}</span><input value={form.note} onChange={(x) => setForm({ ...form, note: x.target.value })} /></label>
      <button type="button" className="pp-bouton" disabled={etat === "envoi"} onClick={envoyer}>{etat === "envoi" ? t.envoi : t.envoyer}</button>
      {etat && etat !== "envoi" && <p className="tb-note" role="status">{etat}</p>}
      <p className="tb-note">{t.confidentialite}</p>
    </div>
  );
}

// Partage de la fiche : lien direct vers la fiche, par WhatsApp ou le partage natif du téléphone
// 3 déc. 2026 (v43) : un partage est compté quand il a vraiment lieu (pas si la cliente annule la fenêtre du téléphone)
function PartagerFiche({ f, t, onPartage }) {
  const lien = `${window.location.origin}${window.location.pathname}#/pros/${f.id}`;
  const texte = t.partageTexte(f.nomCommercial);
  const partager = async () => {
    if (navigator.share) { try { await navigator.share({ title: f.nomCommercial, text: texte, url: lien }); if (onPartage) onPartage(); return; } catch (e) { return; } }
    if (onPartage) onPartage();
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texte}\n${lien}`)}`, "_blank", "noopener,noreferrer");
  };
  return <div className="fp-actions"><button type="button" className="fp-bouton fp-bouton-contour" onClick={partager}>{t.partager}</button></div>;
}

// Agrandissement d'une photo : un clic ouvre, un clic ou Échap ferme
function Agrandie({ src, onFermer }) {
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onFermer(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onFermer]);
  return (
    <div className="fp-zoom" role="dialog" aria-modal="true" onClick={onFermer}>
      <img src={src} alt="" />
    </div>
  );
}

// 4 déc. 2026 (Rebecca) : fiche remplie en hébreu → l'hébreu reste, la traduction française s'affiche juste dessous
// (seulement quand le site est en français ; en hébreu, le texte d'origine suffit)
function Trad({ v, bloc }) {
  if (!v) return null;
  const Balise = bloc ? "p" : "small";
  return <Balise className="fp-trad" lang="fr" dir="ltr" style={{ display: "block", opacity: 0.85, fontStyle: "italic", whiteSpace: bloc ? "pre-line" : undefined, marginTop: bloc ? -6 : 0 }}><span aria-label="Traduction française">🇫🇷 </span>{v}</Balise>;
}
const resume = (s) => `${String(s).replace(/\s+/g, " ").slice(0, 110)}${String(s).length > 110 ? "…" : ""}`;

function Fiche({ f, categories, ouverte, onOuvrir, apercu, t, langue }) {
  const img = useImagesPro(f.id);
  const tr = langue === "fr" ? traductionDe(f) : {};
  const [zoom, setZoom] = useState(null);
  useEffect(() => {
    if (ouverte && !apercu) { compterPro(f.id, "visites"); compterEvenement("annuaire", f.id, "vue"); }
  }, [ouverte, f.id, apercu]);
  return (
    <article className={"pp-bloc" + (f.activiteRS ? " pp-fiche-rs" : "")} style={{ padding: 12 }}>
      <button type="button" onClick={onOuvrir} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 12, alignItems: "center", width: "100%" }} aria-expanded={ouverte}>
        {(f.activiteRS && LOGOS_RS[prestationDeFiche(f)]) || img.logo ? <img src={(f.activiteRS && LOGOS_RS[prestationDeFiche(f)]) || img.logo} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: f.activiteRS ? "50%" : 12 }} /> : <span className="fp-logo-vide" aria-hidden="true">{String(f.nomCommercial || "?").trim().charAt(0).toUpperCase()}</span>}
        <span style={{ flex: 1 }}>
          <strong style={{ fontSize: "1.1em" }}><bdi>{f.nomCommercial}</bdi></strong>{tr.nomCommercial && <small lang="fr" style={{ marginInlineStart: 6, fontStyle: "italic", opacity: 0.85 }}>({tr.nomCommercial})</small>}
          {f.verifie && <span title={t.verifieTitre} style={{ marginInlineStart: 6 }}>{t.verifie}</span>}
          {f.activiteRS && <small className="pp-badge-rs">{t.activiteRS}</small>}
          {!f.activiteRS && f.avantJusqua && f.avantJusqua >= new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }) && <small className="pp-badge-rs" title="Partenaire mis en avant">⭐ {langue === "he" ? "מומלץ" : "À la une"}</small>}
          <br />
          <small>{[(nomMetier(categories.find((c) => c.id === f.categorie), langue) || nomCategorie(categories, f.categorie) || "").replace(f.activiteRS ? /\s*\(prochainement\)/i : /$^/, ""), f.metier].filter(Boolean).map((x, i) => <Fragment key={i}>{i > 0 && " · "}<bdi>{x}</bdi></Fragment>)}</small>
          <Trad v={tr.metier} />
          {!tr.metier && <br />}
          {!ouverte && f.description && <small className="fp-resume" dir="auto">{resume(f.description)}</small>}
          {!ouverte && tr.description && <Trad v={resume(tr.description)} />}
          {!ouverte && f.description && !tr.description && <br />}
          <small>📍 <bdi>{lieuFiche(f.villes, f.zone)}</bdi></small>
          {(tr.villes || tr.zone) && <Trad v={lieuFiche(tr.villes || f.villes, tr.zone || f.zone)} />}
          <br />
          <small className="fp-voir" aria-hidden="true">{ouverte ? "Refermer ⌃" : "Voir la fiche ›"}</small>
        </span>
      </button>
      {ouverte && (
        <div style={{ marginTop: 10 }}>
          {(img.photos || []).length > 0 && (
            <div style={{ display: "flex", gap: 6, overflowX: "auto", margin: "8px 0" }}>
              {img.photos.map((p, i) => <button key={i} type="button" className="fp-photo" onClick={() => setZoom(p)} aria-label="Agrandir la photo"><img src={p} alt="" /></button>)}
            </div>
          )}
          {f.description && <p dir="auto" style={{ whiteSpace: "pre-line" }}>{f.description}</p>}
          <Trad v={tr.description} bloc />
          {f.prestations && <div className="fp-prestations"><b>{t.prestations}</b><bdi className="fp-liste">{f.prestations}</bdi>{tr.prestations && <Trad v={tr.prestations} bloc />}</div>}
          <p><b>{t.tarifs}</b> {f.tarifs === "Sur devis" ? t.surDevis : <bdi>{f.tarifs}</bdi>}{tr.tarifs && <Trad v={tr.tarifs} />}</p>
          {f.horaires && <p>🕒 <bdi>{f.horaires}</bdi>{tr.horaires && <Trad v={tr.horaires} />}</p>}
          {(f.langues || []).length > 0 && <p>🗣️ {f.langues.map((l) => (t.nomsLangues && t.nomsLangues[l]) || l).join(", ")}</p>}
          {f.siteDigital && <p><a className="lien" href={`${f.siteDigital}${f.siteDigital.includes("?") ? "&" : "?"}s=annuaire`} onClick={() => !apercu && compterEvenement("annuaire", f.id, "catalogue")} target="_blank" rel="noopener noreferrer">{t.voirPage} ({libelleFormule(f.formule)})</a></p>}
          {(f.instagram || f.facebook || f.tiktok || f.siteWeb) && (
            <p>{t.reseaux}{" "}
              {[["instagram", t.instagram], ["facebook", t.facebook], ["tiktok", t.tiktok || "TikTok"], ["siteWeb", t.siteWeb]].filter(([k]) => f[k]).map(([k, l], i) => <Fragment key={k}>{i > 0 && " · "}<a className="lien" onClick={() => !apercu && compterEvenement("annuaire", f.id, "reseaux")} href={f[k]} target="_blank" rel="noopener noreferrer">{l}</a></Fragment>)}
            </p>
          )}
          {f.activiteRS && <p><a className="pp-bouton" href={prestationDeFiche(f) ? `#/rs/${prestationDeFiche(f)}` : "https://rebeccaservices.com"}>{prestationDeFiche(f) ? "Voir les prestations, les tarifs et réserver" : t.voirSiteRS}</a></p>}
          <Contact fiche={f} t={t} onClic={() => !apercu && (compterPro(f.id, "whatsapp"), compterEvenement("annuaire", f.id, "whatsapp"))} onRdv={() => !apercu && (compterPro(f.id, "rdv"), compterEvenement("annuaire", f.id, "rdv"))} />
          <PartagerFiche f={f} t={t} onPartage={() => !apercu && (compterPro(f.id, "partages"), compterEvenement("annuaire", f.id, "partage"))} />
          <ReserverPro f={f} apercu={apercu} t={t} langue={langue} />
          <p className="tb-note" style={{ marginTop: 8 }}>
            {f.activiteRS ? <><b>{t.activiteRS}.</b> {t.activiteRSTexte}</> : <><b>{t.independant}</b> {t.independantTexte}</>}
            {f.verifie ? ` ${t.verifieTexte}` : ""}
          </p>
        </div>
      )}
      {zoom && <Agrandie src={zoom} onFermer={() => setZoom(null)} />}
    </article>
  );
}

export default function ProsAnnuaire({ onAccueil, apercu = false, fichesApercu = null }) {
  const publiques = useAnnuairePros();
  // Aperçu de Rebecca : calculé depuis ses dossiers privés (l'annuaire public reste vide tant que la page est cachée)
  const fiches = fichesApercu || publiques;
  const categories = useCategoriesPros();
  const [filtre, setFiltre] = useState({ categorie: "", ville: "", texte: "" });
  const [langue, setLangue] = useState(langueDepart);
  const hebreu = useHebreuPros() || document.documentElement.lang === "he"; // 4 déc. : ou site entier en hébreu ; 26 nov. 2026 : hébreu caché tant que Rebecca ne l'active pas
  const langueVue = hebreu ? langue : "fr";
  const t = traduction(langueVue);
  const changerLangue = (l) => {
    setLangue(l);
    memoriserLangue(l);
  };
  const [ouverte, setOuverte] = useState(() => idDansLien(window.location.hash));
  useEffect(() => {
    if (apercu) return undefined;
    const suivre = () => setOuverte(idDansLien(window.location.hash));
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, [apercu]);
  const cats = categoriesVisibles(categories || []);
  // une fiche d'un metier cache n'apparait jamais, meme si la liste publique n'est pas encore a jour
  const visibles = useMemo(() => (fiches || []).filter((f) => cats.some((c) => c.id === f.categorie)), [fiches, cats]);
  const accueil = useAccueilV2();
  const liste = rechercherPros(visibles, filtre, accueil ? accueil.prioriteRS : []);
  const villes = villesDesFiches(visibles);
  const ouvrir = (id) => {
    const suite = ouverte === id ? "" : id;
    setOuverte(suite);
    if (!apercu) window.history.replaceState(null, "", suite ? `#/pros/${suite}` : "#/pros");
  };
  return (
    <section dir={sens(langueVue)} lang={langueVue}>
      <div className="pp-bloc">
        <div className="tb-actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
          {onAccueil ? <button type="button" className="tdb-retour" onClick={onAccueil}>{t.accueil}</button> : <span />}
          <span className="tb-actions">
            {(hebreu ? LANGUES_SITE : []).map((l) => <button key={l.v} type="button" className={langueVue === l.v ? "pp-bouton" : "bouton-secondaire"} onClick={() => changerLangue(l.v)}>{l.l}</button>)}
          </span>
        </div>
        <h2>{t.titre}</h2>
        <p>{t.intro}</p>
        <label className="champ">
          <span>{t.metier}</span>
          <select value={filtre.categorie} onChange={(e) => setFiltre({ ...filtre, categorie: e.target.value })}>
            <option value="">{t.tousMetiers}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.icone} {nomMetier(c, langueVue)}</option>)}
          </select>
        </label>
        <label className="champ">
          <span>{t.ville}</span>
          <input list="pros-villes" value={filtre.ville} placeholder={t.exVille} onChange={(e) => setFiltre({ ...filtre, ville: e.target.value })} />
          <datalist id="pros-villes">{villes.map((v) => <option key={v} value={v} />)}</datalist>
        </label>
        <label className="champ">
          <span>{t.recherche}</span>
          <input value={filtre.texte} placeholder={t.exRecherche} onChange={(e) => setFiltre({ ...filtre, texte: e.target.value })} />
        </label>
        {!fiches && <p className="tb-note">{t.chargement}</p>}
        {fiches && !liste.length && <p className="tb-note">{visibles.length ? t.aucunResultat : t.bientot}</p>}
      </div>
      {liste.map((f) => <Fiche key={f.id} f={f} categories={cats} ouverte={ouverte === f.id} onOuvrir={() => ouvrir(f.id)} apercu={apercu} t={t} langue={langueVue} />)}
      {!apercu && (
        <div className="pp-bloc">
          <p><b>{t.vousEtesPro}</b> {t.rejoindre}</p>
          <a className="bouton-secondaire" href="#/pro">{t.decouvrir}</a>
        </div>
      )}
    </section>
  );
}
