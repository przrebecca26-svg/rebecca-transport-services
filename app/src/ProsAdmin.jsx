import { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from "firebase/firestore";
import { etatPlan, paiementsPourEcheance, messageRappel, repartirSelonPlan, paiementsARepartir, bilanFacilite } from "./pricing/planPaiement.js";
import { contratPdfDepuisSections } from "./pricing/contratPro.js";
import { partagerPdf } from "./pricing/pdfSimple.js";
import { auth, db } from "./firebase.js";
import { droitsEspacePro, memesDroits } from "./pricing/pros.js";
import { ecrireDroitsPage } from "./pagesProBase.js";
import ClubPartenairesAdmin from "./ClubPartenairesAdmin.jsx";
import { analyserClub, codeParrainage } from "./pricing/club.js";
import { useRegistreClub, useReglagesClub } from "./clubBase.js";
import {
  FORMULES_PRO, LANGUES, LIBELLES_ETAT_JUSTIF, STATUTS_PRO, TYPES_JUSTIF, ajouterJournal, alertesJustificatifs, changerStatut, dossierVide, raisonHorsAnnuaire, libellesInterets,
  erreursDossier, etatJustif, fichePublique, importerCandidature, formuleAvecPage, justificatifsDemandes, libelleFormule, libelleStatutPro, manquePourBadge,
  nomCategorie, normaliserDossier, nouvelIdPro, statutsPossibles, annuairePublic, etatAbonnement, lireAbonnement, repartirPaiement, encaisseCreation, livraisonsDuPro, encaisseDe,
  tableauReseau, nouveauCodeInvitation, lienEspacePro, messageInvitationPro, formuleAvecAgenda, activitesRSManquantes,
  champsEnHebreu, traductionsManquantes, TRADUCTIONS_INITIALES } from "./pricing/pros.js";
import { statsRdv } from "./pricing/prosAgenda.js";
import { bilanEcheances } from "./pricing/digital.js";
import { reduirePhoto } from "./photoReduite.js";
import { lienWhatsApp } from "./pricing/navigation.js";
import {
  aujourdhuiIsrael, enregistrerCategories, enregistrerDossiers, enregistrerImagesPro, enregistrerJustifPhoto, supprimerCandidature, supprimerImagesPro,
  supprimerJustifPhoto, useCandidaturesPros, useCategoriesPros, useDossiersPros, useImagesPro, useJustifPhoto, useStatsPros,
  publierAnnuaire, supprimerEspacePro, enregistrerInvitation, supprimerInvitation, useComptesPros, changerStatutCompte, useTousRdvPros, useCollectionAdmin, rattacherLivraison,
} from "./prosBase.js";
import { PARAMS_DEFAUT, bilanLivraisonPartenaire, eligibilitePro } from "./pricing/livraisonPartenaire.js";
import { bilanTrajet } from "./pricing/finCourse.js";
import { enregistrerParamsLivraisonPartenaire, useParamsLivraisonPartenaire, enregistrerPreuvePaiement, lirePreuvePaiement, supprimerPreuvePaiement } from "./prosBase.js";
import ProsAnnuaire from "./components/ProsAnnuaire.jsx";
import { useGrilleDigitalPro } from "./components/DigitalPro.jsx";
import { prixDeDepart } from "./pricing/pagesPro.js";
import RecuperationDossier from "./components/RecuperationDossier.jsx";
import { usePagesAdmin } from "./pagesProBase.js";
import ProInscription from "./components/ProInscription.jsx";

// 4 déc. 2026 (Rebecca, 10 h 07) : fiche remplie en hébreu → on garde l'hébreu et on ajoute la traduction française,
// affichée en dessous dans l'annuaire. Un champ par texte écrit en hébreu ; vide = pas de traduction sous ce champ.
function TraductionFr({ d, setD }) {
  const champs = champsEnHebreu(d);
  if (!champs.length) return null;
  const tr = { ...(TRADUCTIONS_INITIALES[d.id] || {}), ...(d.traductionFr || {}) };
  const manque = traductionsManquantes({ ...d, traductionFr: tr });
  const maj = (k, v) => setD({ ...d, traductionFr: { ...tr, [k]: v } });
  const [etat, setEtat] = useState("");
  // 4 déc. 2026 (suggestion 1 validée) : traduction automatique Google des champs encore vides (Rebecca relit, puis Enregistrer)
  const auto = async () => {
    const vides = manque.length ? manque : champs;
    setEtat("Traduction…");
    try {
      const u = auth.currentUser;
      const r = await fetch("/api/traduire", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${u ? await u.getIdToken() : ""}` }, body: JSON.stringify({ textes: Object.fromEntries(vides.map((c) => [c.v, d[c.v]])) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setEtat(j.erreur === "cle" ? "La clé Google de traduction n'est pas encore posée dans Netlify (voir le guide)." : "Traduction impossible pour le moment. Tu peux l'écrire à la main.");
      const t = j.traductions || {};
      setD({ ...d, traductionFr: { ...tr, ...Object.fromEntries(Object.entries(t).filter(([, v]) => v)) } });
      return setEtat(`✓ ${Object.keys(t).length} champ(s) traduit(s) automatiquement : relis puis « Enregistrer ».`);
    } catch { return setEtat("Traduction impossible (connexion)."); }
  };
  return (
    <fieldset className="champ" lang="fr">
      <legend>🇫🇷 Traduction française (fiche écrite en hébreu)</legend>
      <span className="aide">L'hébreu reste affiché ; ta traduction apparaît juste en dessous sur l'annuaire.{manque.length ? ` À traduire : ${manque.map((c) => c.l).join(", ")}.` : " ✓ Tout est traduit."} N'oublie pas « Enregistrer ».</span>
      <button type="button" className="bouton-secondaire" onClick={auto} disabled={etat === "Traduction…"}>🤖 {manque.length ? "Traduire automatiquement" : "Retraduire automatiquement"}</button>
      {etat && <span className="aide" role="status">{etat}</span>}
      {champs.map((c) => (
        <label key={c.v} className="champ">
          <span>{c.l} — <bdi dir="rtl" style={{ opacity: 0.7 }}>{String(d[c.v]).slice(0, 60)}{String(d[c.v]).length > 60 ? "…" : ""}</bdi></span>
          {c.multi ? <textarea rows={3} value={tr[c.v] || ""} onChange={(e) => maj(c.v, e.target.value)} /> : <input value={tr[c.v] || ""} onChange={(e) => maj(c.v, e.target.value)} />}
        </label>
      ))}
    </fieldset>
  );
}

// ESPACE DE REBECCA : PROFESSIONNELS PARTENAIRES (25 nov. 2026)
// Dossiers privés, statuts (brouillon -> soumis -> en examen -> accepté / refusé / suspendu), journal des décisions,
// justificatifs privés avec dates de validité, badge « Partenaire vérifié » donné à la main, photos publiques,
// métiers, aperçu de l'annuaire. Seules les fiches acceptées et actives sortent dans l'annuaire public.

const fmtDate = (ms) => (ms ? new Date(ms).toLocaleString("fr-FR", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const COULEUR_ETAT = { manquant: "#b88", a_controler: "#d9a441", valide: "#5cb85c", bientot: "#d9a441", expire: "#e05a5a" };

function JustifLigne({ id, type, piece, demande, onChange, aujourdhui }) {
  const [voir, setVoir] = useState(false);
  const [info, setInfo] = useState("");
  const photo = useJustifPhoto(id, type, voir);
  const j = piece || { recu: false, controle: false, expire: "", note: "", photo: false };
  const etat = etatJustif(piece, aujourdhui);
  const ajouterPhoto = async (fichier) => {
    setInfo("Préparation…");
    try {
      const p = await reduirePhoto(fichier, { cote: 1400, maxOctets: 700000 });
      await enregistrerJustifPhoto(id, type, p);
      onChange({ ...j, recu: true, photo: true });
      setInfo("✓ Photo enregistrée (privée)");
    } catch (e) {
      setInfo(e.message || "Enregistrement impossible.");
    }
  };
  const retirerPhoto = async () => {
    try {
      await supprimerJustifPhoto(id, type);
      onChange({ ...j, photo: false });
      setVoir(false);
    } catch {
      setInfo("Suppression impossible.");
    }
  };
  return (
    <div style={{ borderTop: "1px solid #333", padding: "8px 0" }}>
      <p style={{ margin: 0 }}>
        <b>{TYPES_JUSTIF.find((t) => t.v === type).l}</b>{demande ? " *" : ""} · <span style={{ color: COULEUR_ETAT[etat] }}>{LIBELLES_ETAT_JUSTIF[etat]}</span>
      </p>
      <div className="tb-actions">
        <label className="case"><input type="checkbox" checked={j.recu} onChange={() => onChange({ ...j, recu: !j.recu })} /><span>Reçu</span></label>
        <label className="case"><input type="checkbox" checked={j.controle} disabled={!j.recu} onChange={() => onChange({ ...j, controle: !j.controle })} /><span>Contrôlé</span></label>
      </div>
      <label className="champ"><span>Valable jusqu'au (si le document expire)</span><input type="date" value={j.expire} onChange={(e) => onChange({ ...j, expire: e.target.value })} /></label>
      <label className="champ"><span>Note</span><input value={j.note} onChange={(e) => onChange({ ...j, note: e.target.value })} /></label>
      <div className="tb-actions">
        <label className="bouton-secondaire" style={{ cursor: "pointer" }}>
          📷 {j.photo ? "Remplacer la photo" : "Ajouter la photo"}
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => e.target.files[0] && ajouterPhoto(e.target.files[0])} />
        </label>
        {j.photo && <button type="button" className="bouton-secondaire" onClick={() => setVoir(!voir)}>{voir ? "Cacher" : "👁 Voir"}</button>}
        {j.photo && <button type="button" className="bouton-secondaire" onClick={retirerPhoto}>Supprimer la photo</button>}
      </div>
      {voir && photo === null && <p className="tb-note">Chargement…</p>}
      {voir && photo && <img src={photo} alt="" style={{ width: "100%", borderRadius: 8, marginTop: 6 }} />}
      {info && <p className="tb-note" role="status">{info}</p>}
    </div>
  );
}

function PhotosPubliques({ id }) {
  const img = useImagesPro(id);
  const [info, setInfo] = useState("");
  const sauver = async (suite) => {
    try {
      await enregistrerImagesPro(id, suite);
      setInfo("✓ Enregistré");
    } catch {
      setInfo("Enregistrement impossible (4 photos maximum, réduites).");
    }
  };
  const ajouter = async (fichiers, logo) => {
    setInfo("Préparation…");
    try {
      if (logo) return sauver({ ...img, logo: await reduirePhoto(fichiers[0], { cote: 400, maxOctets: 60000 }) });
      const nouv = [];
      for (const x of [...fichiers].slice(0, 4)) nouv.push(await reduirePhoto(x, { cote: 1000, maxOctets: 180000 }));
      return sauver({ ...img, photos: [...(img.photos || []), ...nouv].slice(0, 4) });
    } catch (e) {
      setInfo(e.message || "Photo illisible.");
    }
    return undefined;
  };
  return (
    <div className="champ">
      <span>Logo et photos publiques (4 maximum)</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {img.logo && <img src={img.logo} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10 }} />}
        {(img.photos || []).map((p, i) => (
          <span key={i} style={{ position: "relative" }}>
            <img src={p} alt="" style={{ height: 70, borderRadius: 8 }} />
            <button type="button" aria-label="Retirer" onClick={() => sauver({ ...img, photos: img.photos.filter((_, k) => k !== i) })} style={{ position: "absolute", top: 0, right: 0 }}>✕</button>
          </span>
        ))}
      </div>
      <div className="tb-actions">
        <label className="bouton-secondaire" style={{ cursor: "pointer" }}>Logo<input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => e.target.files.length && ajouter(e.target.files, true)} /></label>
        <label className="bouton-secondaire" style={{ cursor: "pointer" }}>+ Photos<input type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => e.target.files.length && ajouter(e.target.files, false)} /></label>
      </div>
      {info && <span className="aide" role="status">{info}</span>}
    </div>
  );
}

const shek = (n) => `${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString("fr-FR")} ₪`;
const MOYENS = ["Espèces", "Bit", "Revolut", "PayPal", "Virement", "Carte bancaire"];

// Espace pro (agenda) : invitation liée à l'e-mail du pro, comptes liés, suspension
function EspaceProAdmin({ d, set, sauver, comptes, rdvs }) {
  const [info, setInfo] = useState("");
  const lies = comptes.filter((c) => c.proId === d.id);
  const lien = d.codeInvitation ? lienEspacePro(d.codeInvitation) : "";
  const tel = d.whatsapp || d.telephone;
  const mois = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }).slice(0, 7);
  const st = statsRdv(rdvs.filter((r) => r.proId === d.id), `${mois}-01`, `${mois}-31`);
  const creer = async () => {
    if (!d.compteEmail) return setInfo("Écris d'abord l'adresse e-mail avec laquelle il se connectera.");
    const code = d.codeInvitation || nouveauCodeInvitation();
    try {
      await enregistrerInvitation(code, { proId: d.id, email: d.compteEmail, nom: d.nomCommercial });
      await sauver(ajouterJournal({ ...d, codeInvitation: code }, "Lien de l'espace pro créé"), "✓ Lien créé");
    } catch {
      setInfo("Création impossible : les règles Firebase v37 doivent être publiées.");
    }
    return undefined;
  };
  const retirer = async () => {
    try {
      await supprimerInvitation(d.codeInvitation);
      await sauver(ajouterJournal({ ...d, codeInvitation: "" }, "Lien de l'espace pro retiré"), "✓ Lien retiré");
    } catch {
      setInfo("Impossible pour l'instant.");
    }
  };
  return (
    <>
      <h4>Espace pro et agenda</h4>
      {!formuleAvecAgenda(d.formule, d.formule === "business" ? ["agenda"] : []) && <p className="tb-note">L'agenda en ligne est prévu pour Business (module agenda) et Pack Pro.</p>}
      <label className="champ"><span>E-mail de connexion du pro</span><input type="email" value={d.compteEmail} onChange={(e) => set("compteEmail", e.target.value)} /></label>
      <div className="tb-actions">
        {!d.codeInvitation && <button type="button" className="bouton-secondaire" onClick={creer}>Créer son lien d'espace pro</button>}
        {d.codeInvitation && tel && <a className="pp-bouton" href={lienWhatsApp(tel, messageInvitationPro(d, lien))} target="_blank" rel="noopener noreferrer">💬 Lui envoyer son lien</a>}
        {d.codeInvitation && <button type="button" className="bouton-secondaire" onClick={retirer}>Retirer le lien</button>}
      </div>
      {lien && <p className="tb-note" style={{ wordBreak: "break-all" }}>{lien}</p>}
      {lies.map((c) => (
        <div key={c.uid} className="tb-actions" style={{ alignItems: "center" }}>
          <span style={{ flex: 1 }}>👤 {c.email} · {c.statut === "actif" ? "actif" : "suspendu"}</span>
          <button type="button" className="bouton-secondaire" onClick={() => changerStatutCompte(c.uid, c.statut === "actif" ? "suspendu" : "actif").catch(() => setInfo("Impossible pour l'instant."))}>{c.statut === "actif" ? "Suspendre l'accès" : "Réactiver"}</button>
        </div>
      ))}
      {(st.total > 0 || lies.length > 0) && <p className="tb-note">Ce mois-ci : {st.total} rendez-vous · {st.enLigne} demandés en ligne · {st.termines} terminés · {st.annules} annulés ou refusés</p>}
      {info && <p className="erreur">{info}</p>}
    </>
  );
}

// Abonnement mensuel : montant du devis accepté (recopié par Rebecca), paiements à part des livraisons
// 4 déc. 2026 (Rebecca, 13 h 53) : la vitrine se crée depuis la fiche → Pages des pros, onglet « Forfait et tarif »
const ouvrirVitrine = (id) => {
  try { sessionStorage.setItem("rs-ouvrir-pro", id); } catch { /* stockage indisponible */ }
  window.dispatchEvent(new CustomEvent("rs-aller", { detail: "pages-pros" }));
};
const MOYENS_PLAN = ["Bit", "PayBox", "Revolut", "Espèces", "Virement", "PayPal"];
// Échéancier du tarif accepté : un mois par ligne (création + abonnement), reçu / en attente, preuve, rappel WhatsApp
function PlanPaiement({ d, ab, sauver }) {
  const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
  const [liens, setLiens] = useState({});
  useEffect(() => onSnapshot(doc(db, "reglages", "paiement"), (x) => setLiens(x.exists() ? x.data() : {}), () => {}), []);
  const [moyen, setMoyen] = useState("Bit");
  const [ouvert, setOuvert] = useState("");
  const [preuve, setPreuve] = useState("");
  const [info, setInfo] = useState("");
  const [tout, setTout] = useState(false);
  const et = etatPlan(ab.plan, ab.paiements, auj);
  const fac = bilanFacilite(ab.plan, ab.paiements, auj);
  const aRepartir = paiementsARepartir(ab.plan, ab.paiements);
  const tel = d.whatsapp || d.telephone;
  // 4 déc. 2026, 14 h 29 : un paiement déjà noté est réparti (création + abonnement) sans créer de 2e encaissement
  const repartir = async () => {
    let liste = [...ab.paiements];
    for (const { x } of aRepartir) {
      const mois = x.mois || String(x.date).slice(0, 7);
      const r = repartirSelonPlan(ab.plan, x, liste.filter((y) => (y.echeance || y.mois || String(y.date).slice(0, 7)) === mois));
      if (r && r.length) liste = liste.flatMap((y) => (y === x ? r : [y]));
    }
    await sauver({ ...d, abonnement: { ...ab, paiements: liste } }, "✓ Paiement réparti selon l'échéancier");
  };
  const choisirPreuve = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { setPreuve(await reduirePhoto(f, { cote: 1200, qualite: 0.75, maxOctets: 400000 })); } catch (x) { setInfo((x && x.message) || "Photo impossible."); }
  };
  const recu = async (l) => {
    let cle = "";
    if (preuve) {
      cle = Date.now().toString(36);
      try { await enregistrerPreuvePaiement(d.id, cle, preuve); } catch { return setInfo("Preuve non enregistrée (connexion ?). Réessaie."); }
    }
    const lignes = paiementsPourEcheance(l, { date: auj, moyen, preuve: cle });
    await sauver({ ...d, abonnement: { ...ab, paiements: [...lignes, ...ab.paiements] } }, `✓ Paiement du ${l.date.split("-").reverse().join("/")} noté`);
    setOuvert(""); setPreuve(""); setInfo("");
  };
  const STATUT = { recu: ["✅", "Reçu"], en_retard: ["🔴", "En retard"], bientot: ["🟠", "Dans 48 h"], a_venir: ["⚪", "En attente"] };
  const lignes = tout ? et.lignes : et.lignes.filter((l, i) => l.statut !== "a_venir" || i === et.lignes.findIndex((x) => x.statut === "a_venir") || l.date.slice(0, 7) <= auj.slice(0, 7));
  return (
    <div className="pp-bloc" style={{ margin: "8px 0" }}>
      <b>📅 Échéancier</b>
      {aRepartir.length > 0 && (
        <div className="tb-note" style={{ border: "1px solid #e7a9b4", borderRadius: 10, padding: 8, margin: "6px 0" }}>
          ⚠️ {aRepartir.length === 1 ? "Un paiement déjà noté n'est pas encore réparti" : `${aRepartir.length} paiements déjà notés ne sont pas encore répartis`} entre création et abonnement ({aRepartir.map(({ x }) => `${shek(x.montant)} le ${x.date.split("-").reverse().join("/")}`).join(", ")}).
          <br /><button type="button" className="pp-bouton" style={{ marginTop: 6 }} onClick={repartir}>Répartir selon l'échéancier (sans nouvel encaissement)</button>
        </div>
      )}
      {fac && <p className="tb-note"><b>Facilité de paiement :</b> {fac.reglees} mensualité(s) réglée(s) sur {fac.nb} · reste {shek(fac.reste)} sur les {fac.nb} premières · abonnement encaissé {shek(fac.abonnementEncaisse)} · ensuite {shek(fac.ensuite)} / mois</p>}
      <p className="tb-note">{et.creationTotale > 0 ? `Création : ${shek(et.creationRecue)} reçus sur ${shek(et.creationTotale)}${et.creationReste > 0 ? ` (reste ${shek(et.creationReste)})` : " ✓"} · ` : ""}Abonnement : {shek(ab.plan.mensuel)} / mois{et.finEngagement ? ` · engagée jusqu'au ${et.finEngagement.split("-").reverse().join("/")}, puis abonnement résiliable à tout moment` : " · résiliable à tout moment"}</p>
      {lignes.map((l) => {
        const [ic, lib] = STATUT[l.statut];
        const enRetard = l.statut === "en_retard";
        return (
          <div key={l.cle} className="tb-note" style={{ borderTop: "1px solid #3a3034", padding: "6px 0" }}>
            {ic} <b>{l.date.split("-").reverse().join("/")}</b> · <b>{shek(l.total)}</b>{l.creation > 0 && l.abonnement > 0 ? ` (création ${shek(l.creation)}${l.nbVersements > 1 ? ` ${l.rangCreation}/${l.nbVersements}` : ""} + abonnement ${shek(l.abonnement)})` : l.creation > 0 ? " (création)" : " (abonnement)"} · {lib}{l.recu > 0 && l.statut !== "recu" ? ` · déjà reçu ${shek(l.recu)}` : ""}{l.paiements.length ? ` · ${[...new Set(l.paiements.map((x) => x.moyen))].join(", ")}` : ""}
            {l.statut !== "recu" && (
              <div className="tb-actions" style={{ marginTop: 4 }}>
                {ouvert !== l.cle ? <button type="button" className="bouton-secondaire" onClick={() => { setOuvert(l.cle); setPreuve(""); }}>✓ Reçu</button> : (
                  <>
                    <select value={moyen} onChange={(e) => setMoyen(e.target.value)}>{MOYENS_PLAN.map((m) => <option key={m}>{m}</option>)}</select>
                    <label className="bouton-secondaire" style={{ cursor: "pointer" }}>🧾 {preuve ? "Preuve ✓" : "Preuve (facultatif)"}<input type="file" accept="image/*" onChange={choisirPreuve} style={{ display: "none" }} /></label>
                    <button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={() => recu(l)}>Confirmer {shek(l.reste)}</button>
                    <button type="button" className="bouton-secondaire" onClick={() => setOuvert("")}>Annuler</button>
                  </>
                )}
                {tel && (l.statut === "bientot" || enRetard || l === et.prochaine) && <a className="bouton-secondaire" href={lienWhatsApp(tel, messageRappel({ prenom: d.prenom, nomCommercial: d.nomCommercial, e: l, liensPaiement: liens, enRetard }))} target="_blank" rel="noopener noreferrer">💬 Rappel</a>}
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="bouton-secondaire" onClick={() => setTout(!tout)}>{tout ? "Masquer les mois suivants" : "Voir tous les mois"}</button>
      {info && <p className="tb-note">⚠️ {info}</p>}
      <p className="tb-note">« Confirmer » enregistre tout de suite (création et abonnement notés à part). Tu reçois une alerte 48 h avant chaque échéance.</p>
    </div>
  );
}
// Contrats envoyés à signer (#/signer/CODE) : statut et PDF signé
function ContratsSignes({ d }) {
  const [liste, setListe] = useState([]);
  useEffect(() => (d.id ? onSnapshot(query(collection(db, "contratsProsSignes"), where("proId", "==", d.id)), (s) => setListe(s.docs.map((x) => ({ code: x.id, ...x.data() })).sort((a, b) => (b.contratLeMs || 0) - (a.contratLeMs || 0))), () => setListe([])) : undefined), [d.id]);
  if (!liste.length) return null;
  const pdf = (c) => {
    let sections = [];
    try { sections = JSON.parse(c.sections || "[]"); } catch { /* illisible */ }
    const signeLe = c.signeLe && c.signeLe.toDate ? c.signeLe.toDate().toISOString() : "";
    partagerPdf(contratPdfDepuisSections({ ...c, sections, signeLe }), `Contrat-${c.numero}${c.statut === "signe" ? "-signe" : ""}.pdf`, "Contrat Rebecca Services").catch(() => {});
  };
  return (
    <div className="pp-bloc" style={{ margin: "8px 0" }}>
      <b>✍️ Contrats</b>
      {liste.map((c) => (
        <p key={c.code} className="tb-note">
          n° {c.numero} · {c.statut === "signe" ? `✅ Signé${c.signataire ? ` par ${c.signataire}` : ""}${c.signeLe && c.signeLe.toDate ? ` le ${c.signeLe.toDate().toLocaleDateString("fr-FR")}` : ""}` : c.statut === "annule" ? "Remplacé" : "⏳ En attente de signature"}{" "}
          <button type="button" className="bouton-secondaire" onClick={() => pdf(c)}>📄 PDF{c.statut === "signe" ? " signé" : ""}</button>
          {c.statut === "a_signer" && <button type="button" className="bouton-secondaire" onClick={() => updateDoc(doc(db, "contratsProsSignes", c.code), { statut: "annule" }).catch(() => {})}>Retirer</button>}
        </p>
      ))}
    </div>
  );
}

// Prix de la grille Digital pour la formule choisie (4 déc. 2026) : rien n'est modifié ici
function PrixGrille({ formule }) {
  const grille = useGrilleDigitalPro();
  if (!grille || !formule || formule === "referencement") return null;
  const p = prixDeDepart(grille, formule, []);
  if (!p.creation && !p.mensuel) return null;
  return <p className="tb-note">💰 Ta grille : création <b>{shek(p.creation)}</b> + abonnement <b>{shek(p.mensuel)} / mois</b>. Remise, logo, offert et paiement en plusieurs fois : bouton « 💼 Forfait, tarif, contrat » plus bas.</p>;
}

function Abonnement({ d, setD, sauver }) {
  const ab = lireAbonnement(d.abonnement);
  const [p, setP] = useState({ date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }), montant: "", moyen: "Bit", objet: "abonnement" });
  const creation = encaisseCreation(d.abonnement);
  const [preuve, setPreuve] = useState("");
  const [vue, setVue] = useState(null);
  const [infoP, setInfoP] = useState("");
  const choisirPreuve = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { setPreuve(await reduirePhoto(f, { cote: 1200, qualite: 0.75, maxOctets: 400000 })); setInfoP(""); } catch (x) { setInfoP((x && x.message) || "Photo impossible."); }
  };
  const noter = async () => {
    let lignes = repartirPaiement(p, ab.mensuel, ab.plan);
    if (!lignes.length) return;
    if (preuve) {
      if (!d.id) return setInfoP("Enregistre d'abord le dossier, puis ajoute la preuve.");
      const cle = Date.now().toString(36);
      try { await enregistrerPreuvePaiement(d.id, cle, preuve); lignes = lignes.map((l) => ({ ...l, preuve: cle })); } catch { return setInfoP("Preuve non enregistrée (connexion ?). Réessaie."); }
    }
    maj({ paiements: [...lignes, ...ab.paiements] });
    setP({ ...p, montant: "" }); setPreuve(""); setInfoP("");
  };
  const voir = async (cle) => {
    if (vue && vue.cle === cle) return setVue(null);
    const photo = await lirePreuvePaiement(d.id, cle).catch(() => "");
    setVue({ cle, photo });
  };
  const retirer = (i) => {
    const x = ab.paiements[i];
    const reste = ab.paiements.filter((_, n) => n !== i);
    if (x.preuve && !reste.some((y) => y.preuve === x.preuve)) supprimerPreuvePaiement(d.id, x.preuve).catch(() => {});
    maj({ paiements: reste });
  };
  const etat = etatAbonnement(ab, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }));
  const maj = (x) => setD({ ...d, abonnement: { ...ab, ...x } });
  return (
    <>
      <h4>Vitrine, paiements et contrat</h4>
      {d.formule && d.formule !== "referencement" && (
        <button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={async () => { if (Object.keys(erreursDossier(d)).length) return; await sauver(d, "✓ Enregistré"); ouvrirVitrine(d.id); }}>💼 Forfait, tarif, contrat et création de sa vitrine</button>
      )}
      {(!d.formule || d.formule === "referencement") && <p className="tb-note">Formule gratuite. Si elle prend une Vitrine, Business ou Pack Pro : change « Formule » plus haut, enregistre, puis le bouton de création de sa vitrine apparaît ici.</p>}
      {ab.plan ? <PlanPaiement d={d} ab={ab} sauver={sauver} /> : d.formule && d.formule !== "referencement" ? <p className="tb-note">L'échéancier apparaît ici dès que tu touches « ✓ Le client accepte ce tarif » dans Forfait et tarif (formule, paiement en plusieurs fois, date du premier versement).</p> : null}
      <ContratsSignes d={d} />
      <h4>Abonnement mensuel</h4>
      <label className="case"><input type="checkbox" checked={ab.actif} onChange={() => maj({ actif: !ab.actif })} /><span>Abonnement en cours</span></label>
      <div className="tb-actions">
        <label className="champ"><span>Montant par mois (celui du devis)</span><input type="number" min="0" value={ab.mensuel || ""} onChange={(e) => maj({ mensuel: Number(e.target.value) })} /></label>
        <label className="champ"><span>Depuis le</span><input type="date" value={ab.debut} onChange={(e) => maj({ debut: e.target.value })} /></label>
      </div>
      {etat.actif && <p className="tb-note">{etat.payes} mois payés sur {etat.dus} · encaissé {shek(etat.encaisse)}{etat.retard ? ` · ⚠️ ${etat.retard} mois en retard` : " · à jour"} · prochaine échéance {etat.prochaine.split("-").reverse().join("/")}</p>}
      <div className="tb-actions" style={{ alignItems: "flex-end" }}>
        <label className="champ"><span>Paiement reçu le</span><input type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} /></label>
        <label className="champ"><span>Montant</span><input type="number" min="0" value={p.montant} onChange={(e) => setP({ ...p, montant: e.target.value })} /></label>
        <label className="champ"><span>Moyen</span><select value={p.moyen} onChange={(e) => setP({ ...p, moyen: e.target.value })}>{MOYENS.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="champ"><span>C'est pour</span><select value={p.objet} onChange={(e) => setP({ ...p, objet: e.target.value })}>
          <option value="abonnement">L'abonnement du mois</option>
          <option value="creation">Un versement de la création du site</option>
          <option value="les-deux">Les deux en un seul paiement</option>
        </select></label>
        <label className="bouton-secondaire" style={{ cursor: "pointer" }}>🧾 {preuve ? "Preuve ajoutée ✓" : "Preuve (facultatif)"}<input type="file" accept="image/*" onChange={choisirPreuve} style={{ display: "none" }} /></label>
        <button type="button" className="bouton-secondaire" onClick={noter}>+ Noter</button>
      </div>
      {preuve && <p className="tb-note"><img src={preuve} alt="Preuve de paiement" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8, verticalAlign: "middle" }} /> <button type="button" className="bouton-secondaire" onClick={() => setPreuve("")}>Retirer la photo</button></p>}
      {infoP && <p className="tb-note">⚠️ {infoP}</p>}
      {p.objet === "les-deux" && <p className="tb-note">{ab.plan ? (Number(p.montant) > 0 ? `Sera réparti selon l'échéancier du mois : ${(repartirPaiement(p, ab.mensuel, ab.plan) || []).map((l) => `${shek(l.montant)} ${l.objet === "creation" ? "de création" : "d'abonnement"}`).join(" + ")}.` : "Indique le montant reçu.") : ab.mensuel > 0 ? (Number(p.montant) > ab.mensuel ? `Sera noté : ${shek(ab.mensuel)} d'abonnement + ${shek(Math.round((Number(p.montant) - ab.mensuel) * 100) / 100)} de création.` : "« Montant par mois » doit être l'abonnement seul (ex. 59), pas la mensualité totale. Mieux : valide d'abord le tarif dans « 💼 Forfait, tarif, contrat » : l'échéancier fera la répartition tout seul.") : "Remplis d'abord « Montant par mois » (l'abonnement seul)."}</p>}
      {creation > 0 && <p className="tb-note">🎨 Création du site : {shek(creation)} encaissé (compté à part des mois d'abonnement).</p>}
      {ab.paiements.map((x, i) => (
        <p key={i} className="tb-note">{x.date.split("-").reverse().join("/")} · {shek(x.montant)} · {x.moyen} · {x.objet === "creation" ? "🎨 création" : "abonnement"} {x.preuve && <button type="button" className="bouton-secondaire" onClick={() => voir(x.preuve)}>🧾 {vue && vue.cle === x.preuve ? "Masquer" : "Preuve"}</button>} <button type="button" className="bouton-secondaire" onClick={() => retirer(i)}>✕</button>
          {vue && vue.cle === x.preuve && i === ab.paiements.findIndex((y) => y.preuve === x.preuve) && (vue.photo ? <img src={vue.photo} alt="Preuve de paiement" style={{ display: "block", maxWidth: "100%", maxHeight: 420, marginTop: 6, borderRadius: 8 }} /> : <span> (photo introuvable)</span>)}</p>
      ))}
      <p className="tb-note">Pense à « Enregistrer » en bas. Ces paiements restent séparés des livraisons. Les versements de la création sont notés à part et ne comptent pas comme des mois d'abonnement.</p>
    </>
  );
}

// « Deux en un » : courses de Rebecca Services faites pour ce pro (grille du site), comptées à part
function Livraisons({ d, demandes, mouvements }) {
  const params = useParamsLivraisonPartenaire();
  const elig = eligibilitePro(d, params || PARAMS_DEFAUT, aujourdhuiIsrael());
  const [choix, setChoix] = useState("");
  const [info, setInfo] = useState("");
  const miennes = livraisonsDuPro(demandes, d.id);
  const total = miennes.reduce((s, x) => s + encaisseDe(x.id, mouvements), 0);
  const candidates = demandes.filter((x) => !x.proPartenaire && ["livraison", "courses", "demenagement", "transport"].includes(x.service)).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 40);
  return (
    <>
      <h4>📦 Livraisons Rebecca Services (deux en un)</h4>
      <p className="tb-note">{miennes.length} course(s) · encaissé {shek(total)} · compté à part de son abonnement Digital. {elig.ok ? "✅ A droit à l'avantage « Livraison partenaire » (Devis rapide → Livraison → 🤝)." : `Tarif public : ${elig.raison}`}</p>
      {miennes.slice(0, 10).map((x) => (
        <p key={x.id} className="tb-note">{String(x.date || "").split("-").reverse().join("/")} · {x.serviceTitre || x.service} · {shek(encaisseDe(x.id, mouvements))}{x.livraisonPartenaire && x.livraisonPartenaire.reduction > 0 ? ` · 🤝 −${shek(x.livraisonPartenaire.reduction)}${x.livraisonPartenaire.exception ? " (exception)" : ""}` : x.livraisonPartenaire && x.livraisonPartenaire.statut === "rentabilite" ? " · ⚠️ rentabilité insuffisante, tarif normal" : ""} <button type="button" className="bouton-secondaire" onClick={() => rattacherLivraison(x.id, null).catch(() => setInfo("Impossible."))}>Détacher</button></p>
      ))}
      <div className="tb-actions">
        <select value={choix} onChange={(e) => setChoix(e.target.value)} style={{ flex: 1 }}>
          <option value="">Rattacher une course…</option>
          {candidates.map((x) => <option key={x.id} value={x.id}>{String(x.date || "").split("-").reverse().join("/")} · {x.serviceTitre || x.service} · {x.nom}</option>)}
        </select>
        <button type="button" className="bouton-secondaire" disabled={!choix} onClick={() => rattacherLivraison(choix, d.id).then(() => setChoix("")).catch(() => setInfo("Impossible."))}>Rattacher</button>
      </div>
      {info && <p className="erreur">{info}</p>}
    </>
  );
}

function FicheDossier({ initial, categories, dossiers, stats, onFermer, donnees }) {
  const [d, setD] = useState(() => normaliserDossier(initial));
  const [motif, setMotif] = useState("");
  const [info, setInfo] = useState("");
  const [err, setErr] = useState({});
  const [confirmSuppr, setConfirmSuppr] = useState(false);
  const auj = aujourdhuiIsrael();
  const cat = categories.find((c) => c.id === d.categorie);
  const demandes = justificatifsDemandes(cat, d.qualificationNecessaire);
  const manque = manquePourBadge(d, categories, auj);
  const st = stats[d.id] || {};
  const set = (k, v) => setD({ ...d, [k]: v });
  const pagesPros = usePagesAdmin("pros");
  const sauver = async (suite = d, texte = "✓ Enregistré") => {
    const e = erreursDossier(suite);
    setErr(e);
    if (Object.keys(e).length) return setInfo("Vérifie les champs signalés.");
    const propre = normaliserDossier({ ...suite, majLeMs: Date.now(), creeLeMs: suite.creeLeMs || Date.now() });
    const liste = dossiers.some((x) => x.id === propre.id) ? dossiers.map((x) => (x.id === propre.id ? propre : x)) : [propre, ...dossiers];
    try {
      await enregistrerDossiers(liste, categories);
      setD(propre);
      setInfo(texte + (fichePublique(propre, categories, auj) ? " · visible dans l'annuaire" : " · pas dans l'annuaire"));
    } catch {
      setInfo("Enregistrement impossible. Vérifie la connexion.");
    }
    return undefined;
  };
  const statut = async (nouveau) => {
    const r = changerStatut(d, nouveau, motif);
    if (r.erreur) return setInfo(r.erreur);
    setMotif("");
    return sauver(r.dossier, `✓ ${libelleStatutPro(nouveau)}`);
  };
  const badge = async () => {
    if (!d.badge && manque.length) return setInfo(`Avant le badge, il manque : ${manque.join(", ")}.`);
    return sauver(ajouterJournal({ ...d, badge: !d.badge }, d.badge ? "Badge « Partenaire vérifié » retiré" : "Badge « Partenaire vérifié » donné"), d.badge ? "✓ Badge retiré" : "✓ Badge donné");
  };
  const supprimer = async () => {
    try {
      await enregistrerDossiers(dossiers.filter((x) => x.id !== d.id), categories, { supprimes: [d.id] });
      await supprimerEspacePro(d.id, d.codeInvitation).catch(() => {});
      await supprimerImagesPro(d.id).catch(() => {});
      for (const t of TYPES_JUSTIF) if ((d.justificatifs[t.v] || {}).photo) await supprimerJustifPhoto(d.id, t.v).catch(() => {});
      onFermer();
    } catch {
      setInfo("Suppression impossible.");
    }
  };
  const champ = (label, k, opts = {}) => (
    <label className="champ">
      <span>{label}</span>
      {opts.multi ? <textarea rows={3} value={d[k]} onChange={(e) => set(k, e.target.value)} /> : <input type={opts.type || "text"} value={d[k]} onChange={(e) => set(k, e.target.value)} />}
      {opts.aide && <span className="aide">{opts.aide}</span>}
      {err[k] && <span className="erreur" role="alert">{err[k]}</span>}
    </label>
  );
  const tel = d.whatsapp || d.telephone;
  return (
    <div className="pp-bloc">
      <button type="button" className="tdb-retour" onClick={onFermer}>← Tous les professionnels</button>
      <h3 style={{ marginBottom: 4 }}>{d.nomCommercial || "Nouveau professionnel"}</h3>
      <p className="tb-note">
        {libelleStatutPro(d.statut)} · {libelleFormule(d.formule)}{d.badge ? " · ✅ vérifié" : ""}{d.source === "inscription" ? " · inscrit depuis le site" : ""}
        {(st.visites || st.whatsapp || st.rdv || st.partages) ? ` · 👁 ${st.visites || 0} visites · 💬 ${st.whatsapp || 0} clics WhatsApp · 📅 ${st.rdv || 0} demandes de rendez-vous · 🔗 ${st.partages || 0} partages` : ""}
      </p>
      {tel && <a className="bouton-secondaire" href={lienWhatsApp(tel, `Bonjour ${d.prenom || d.nomCommercial}, c'est Rebecca de Rebecca Services, au sujet de votre fiche dans l'annuaire des professionnels.`)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>}

      <RecuperationDossier d={d} pages={pagesPros} sauver={sauver} />

      <h4>Décision</h4>
      {statutsPossibles(d.statut).length > 0 && (
        <>
          <label className="champ"><span>Motif (obligatoire pour refuser ou suspendre)</span><input value={motif} onChange={(e) => setMotif(e.target.value)} /></label>
          <div className="tb-actions">
            {statutsPossibles(d.statut).map((s) => <button key={s} type="button" className={s === "accepte" ? "pp-bouton" : "bouton-secondaire"} onClick={() => statut(s)}>{s === "accepte" ? "✓ Accepter et publier" : s === "suspendu" ? "Suspendre" : s === "refuse" ? "✗ Refuser" : libelleStatutPro(s)}</button>)}
          </div>
        </>
      )}
      <div className="tb-actions">
        <button type="button" className="bouton-secondaire" onClick={badge} disabled={!d.badge && manque.length > 0} title={!d.badge && manque.length > 0 ? "Justificatifs incomplets" : ""}>{d.badge ? "Retirer le badge ✅" : manque.length ? "Badge impossible : justificatifs incomplets" : "Donner le badge ✅ Partenaire vérifié"}</button>
      </div>
      {!d.badge && manque.length > 0 && <p className="tb-note">Pour le badge, il manque : {manque.join(", ")}.</p>}
      {d.badge && manque.length > 0 && <p className="erreur">Badge donné mais caché sur le site : {manque.join(", ")}.</p>}

      <h4>Fiche</h4>
      {champ("Nom commercial *", "nomCommercial")}
      <div className="tb-actions">{champ("Prénom", "prenom")}{champ("Nom", "nom")}</div>
      <label className="champ">
        <span>Métier *</span>
        <select value={d.categorie} onChange={(e) => set("categorie", e.target.value)}>
          <option value="">Choisir…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nom}{c.visible ? "" : " (caché)"}</option>)}
        </select>
        {err.categorie && <span className="erreur" role="alert">{err.categorie}</span>}
      </label>
      {champ("Spécialité", "metier")}
      {champ("Présentation", "description", { multi: true })}
      {champ("Prestations", "prestations", { multi: true })}
      {champ("Tarifs indicatifs", "tarifs", { aide: "vide = « Sur devis »" })}
      {champ("Villes *", "villes", { aide: "séparées par des virgules" })}
      {champ("Zone d'intervention", "zone")}
      <fieldset className="champ">
        <legend>Langues</legend>
        {LANGUES.map((l) => <label key={l} className="case"><input type="checkbox" checked={d.langues.includes(l)} onChange={() => set("langues", d.langues.includes(l) ? d.langues.filter((x) => x !== l) : [...d.langues, l])} /><span>{l}</span></label>)}
      </fieldset>
      {champ("Horaires", "horaires")}
      <TraductionFr d={d} setD={setD} />
      {champ("Téléphone", "telephone", { type: "tel" })}
      {champ("WhatsApp", "whatsapp", { type: "tel" })}
      {err.whatsapp && <span className="erreur" role="alert">{err.whatsapp}</span>}
      <label className="case"><input type="checkbox" checked={d.whatsappPublic} onChange={() => set("whatsappPublic", !d.whatsappPublic)} /><span>Numéro affiché sur la fiche (son accord)</span></label>
      {champ("E-mail (privé)", "email", { type: "email" })}
      {champ("Numéro d'osek (privé)", "osek")}
      {champ("Instagram", "instagram", { aide: "@compte ou adresse complète" })}
      {champ("Facebook", "facebook", { aide: "nom de la page ou adresse complète" })}
      {champ("TikTok", "tiktok", { aide: "@compte ou adresse complète" })}
      {champ("Site internet", "siteWeb", { aide: "https://…" })}
      <label className="case"><input type="checkbox" checked={d.activiteRS} onChange={() => set("activiteRS", !d.activiteRS)} /><span>✨ C'est une de mes activités (« Activité Rebecca Services » sur la fiche, à la place de « Prestataire indépendant »)</span></label>
      <label className="case"><input type="checkbox" checked={!!d.demo} onChange={() => set("demo", !d.demo)} /><span>🧪 Fiche de test / démonstration : jamais visible sur le site, et jamais comptée (statistiques, chiffre d'affaires, abonnements, 10 places, rappels). Décoche pour la convertir en vrai client.</span></label>
      <PhotosPubliques id={d.id} />

      <h4>Formule</h4>
      <label className="champ">
        <span>Formule</span>
        <select value={d.formule} onChange={(e) => set("formule", e.target.value)}>
          {FORMULES_PRO.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}
        </select>
        <span className="aide">{FORMULES_PRO.find((f) => f.v === d.formule).detail}.</span>
      </label>
      <PrixGrille formule={d.formule} />
      {formuleAvecPage(d.formule) && champ("Lien de sa page (https://…)", "siteDigital", { aide: "affiché sur sa fiche" })}
      <label className="champ">
        <span>Son projet Digital (devis, création, échéances)</span>
        <select value={d.projetDigital} onChange={(e) => set("projetDigital", e.target.value)}>
          <option value="">Aucun</option>
          {(donnees.projets || []).map((p) => <option key={p.id} value={p.id}>{p.nom || p.entreprise || p.id} {p.formule ? `· ${p.formule}` : ""}</option>)}
        </select>
      </label>
      <Abonnement d={d} setD={setD} sauver={sauver} />
      <EspaceProAdmin d={d} set={set} sauver={sauver} comptes={donnees.comptes} rdvs={donnees.rdvs} />
      <Livraisons d={d} demandes={donnees.demandes || []} mouvements={donnees.mouvements || []} />

      <h4>Justificatifs (privés)</h4>
      <label className="case"><input type="checkbox" checked={d.qualificationNecessaire} onChange={() => set("qualificationNecessaire", !d.qualificationNecessaire)} /><span>Ce métier demande un diplôme ou une qualification</span></label>
      {TYPES_JUSTIF.map((t) => (
        <JustifLigne key={t.v} id={d.id} type={t.v} piece={d.justificatifs[t.v]} demande={demandes.includes(t.v)} aujourdhui={auj} onChange={(j) => setD({ ...d, justificatifs: { ...d.justificatifs, [t.v]: j } })} />
      ))}

      <h4>🤝 Club Partenaires</h4>
      <p className="tb-note">Code de parrainage de ce pro : <b>{codeParrainage(d.id)}</b>{d.miseEnAvantJusqua ? ` · mis en avant jusqu'au ${d.miseEnAvantJusqua.split("-").reverse().join("/")}` : ""}</p>
      {champ("Parrainé par (code RS… du parrain)", "parrain", { aide: "Rempli tout seul quand le pro s'inscrit avec un lien ou un code. Vide = sans parrain." })}

      <h4>Note privée</h4>
      {champ("Visible par toi seule", "notePrivee", { multi: true })}

      <div className="tb-actions" style={{ position: "sticky", bottom: 0, background: "var(--fond, #111)", padding: "8px 0" }}>
        <button type="button" className="pp-bouton" onClick={() => sauver()}>Enregistrer</button>
        <button type="button" className="bouton-secondaire" onClick={onFermer}>Fermer</button>
      </div>
      {info && <p className="tb-note" role="status">{info}</p>}

      <h4>Journal des décisions</h4>
      {d.journal.length ? <ul className="tb-note">{d.journal.map((j, i) => <li key={i}>{fmtDate(j.leMs)} — {j.texte}</li>)}</ul> : <p className="tb-note">Rien pour l'instant.</p>}

      {confirmSuppr ? (
        <div className="tb-actions"><span>Supprimer ce dossier, ses photos, ses justificatifs et son espace pro (agenda, rendez-vous, accès) ?</span><button type="button" className="bouton-secondaire" onClick={supprimer}>Oui, supprimer</button><button type="button" className="bouton-secondaire" onClick={() => setConfirmSuppr(false)}>Non</button></div>
      ) : (
        <button type="button" className="bouton-secondaire" onClick={() => setConfirmSuppr(true)}>🗑 Supprimer le dossier</button>
      )}
    </div>
  );
}

function Metiers({ categories, dossiers }) {
  const [l, setL] = useState(categories);
  const [info, setInfo] = useState("");
  const sauver = async () => {
    try {
      await enregistrerCategories(l.filter((c) => c.nom.trim()), dossiers);
      setInfo("✓ Métiers enregistrés (l'annuaire est mis à jour)");
    } catch {
      setInfo("Enregistrement impossible.");
    }
  };
  const maj = (i, k, v) => setL(l.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  return (
    <div className="pp-bloc">
      <p className="tb-note">Un métier caché retire ses fiches de l'annuaire. La garde d'enfants reste cachée jusqu'à l'avis du juriste.</p>
      {l.map((c, i) => (
        <div key={c.id} className="tb-actions" style={{ alignItems: "center" }}>
          <input value={c.icone} onChange={(e) => maj(i, "icone", e.target.value)} style={{ width: 48 }} aria-label="Icône" />
          <input value={c.nom} onChange={(e) => maj(i, "nom", e.target.value)} style={{ flex: 1 }} aria-label="Nom du métier" />
          <input value={c.nomHe || ""} dir="rtl" placeholder="עברית" onChange={(e) => maj(i, "nomHe", e.target.value)} style={{ flex: 1 }} aria-label="Nom du métier en hébreu" />
          <label className="case"><input type="checkbox" checked={c.visible} onChange={() => maj(i, "visible", !c.visible)} /><span>Visible</span></label>
        </div>
      ))}
      <div className="tb-actions">
        <button type="button" className="bouton-secondaire" onClick={() => setL([...l, { id: `m${Date.now().toString(36)}`, nom: "", icone: "✨", visible: true }])}>+ Ajouter un métier</button>
        <button type="button" className="pp-bouton" onClick={sauver}>Enregistrer</button>
      </div>
      {info && <p className="tb-note" role="status">{info}</p>}
    </div>
  );
}

function CandidaturesEnLigne({ dossiers, categories, onOuvrir }) {
  const { liste, erreur } = useCandidaturesPros(true);
  const [info, setInfo] = useState("");
  if (erreur) return <p className="tb-note">Inscriptions en ligne : pas encore ouvertes (règles Firebase v37 à publier). En attendant, les inscriptions t'arrivent par WhatsApp : crée le dossier avec « + Ajouter un professionnel ».</p>;
  if (!liste || !liste.length) return null;
  // 2 déc. 2026 : « Accepter et publier » en un geste (nom, téléphone et activité visibles tout de suite)
  const publierDirect = async (c) => {
    try {
      const d0 = importerCandidature(c.dossier);
      const r = changerStatut({ ...d0, statut: "en_examen" }, "accepte");
      const d = r.dossier || d0;
      await enregistrerDossiers([d, ...dossiers], categories);
      await supprimerCandidature(c.cle);
      setInfo(`✓ ${d.nomCommercial} est dans l'annuaire${raisonHorsAnnuaire(d, categories) ? ` — attention : ${raisonHorsAnnuaire(d, categories)}` : ""}.`);
    } catch {
      setInfo("Publication impossible.");
    }
  };
  const importer = async (c) => {
    try {
      const d = importerCandidature(c.dossier);
      await enregistrerDossiers([d, ...dossiers], categories);
      await supprimerCandidature(c.cle);
      onOuvrir(d);
    } catch {
      setInfo("Import impossible.");
    }
  };
  return (
    <div className="pp-bloc">
      <h3>📥 Inscriptions reçues ({liste.length})</h3>
      {liste.map((c) => (
        <div key={c.cle} className="tb-actions" style={{ alignItems: "center" }}>
          <span style={{ flex: 1 }}><b>{c.dossier.nomCommercial}</b> · {nomCategorie(categories, c.dossier.categorie)} · {c.dossier.villes}{libellesInterets(c.dossier.interets).length ? <><br /><small>💡 Intéressé par : {libellesInterets(c.dossier.interets).join(", ")}</small></> : null}</span>
          <button type="button" className="pp-bouton" onClick={() => publierDirect(c)}>✓ Accepter et publier</button>
          <button type="button" className="bouton-secondaire" onClick={() => importer(c)}>Examiner</button>
        </div>
      ))}
      {info && <p className="erreur">{info}</p>}
    </div>
  );
}

function TableauReseau({ dossiers, categories, stats, donnees }) {
  const [periode, setPeriode] = useState("mois");
  const auj = aujourdhuiIsrael();
  const bornes = periode === "mois" ? [`${auj.slice(0, 7)}-01`, `${auj.slice(0, 7)}-31`] : periode === "annee" ? [`${auj.slice(0, 4)}-01-01`, `${auj.slice(0, 4)}-12-31`] : ["", "9999-12-31"];
  const recuProjet = (id) => {
    const p = (donnees.projets || []).find((x) => x.id === id);
    return p ? bilanEcheances(p.echeances || [], donnees.mouvements || []).recu : 0;
  };
  const t = tableauReseau({ dossiers, categories, demandes: donnees.demandes || [], mouvements: donnees.mouvements || [], recuProjet, stats, aujourdhui: auj, du: bornes[0], au: bornes[1] });
  return (
    <div className="pp-bloc">
      <div className="tb-actions">
        {[["mois", "Ce mois"], ["annee", "Cette année"], ["tout", "Depuis le début"]].map(([v, l]) => <button key={v} type="button" className={periode === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setPeriode(v)}>{l}</button>)}
      </div>
      <p><b>Professionnels :</b> {t.actifs} actifs · {t.enAttente} en attente · {t.suspendus} suspendus · {t.refuses} refusés</p>
      <p><b>Formules :</b> {FORMULES_PRO.map((f) => `${f.l} ${t.formules[f.v]}`).join(" · ")}</p>
      <p><b>Abonnements :</b> {t.abonnementsActifs} en cours{t.abonnementsEnRetard.length ? ` · ⚠️ en retard : ${t.abonnementsEnRetard.map((x) => `${x.nom} (${x.retard} mois)`).join(", ")}` : " · tous à jour"}</p>
      <p><b>Justificatifs à renouveler :</b> {t.aRenouveler.length ? t.aRenouveler.map((a) => `${a.nom} (${a.piece})`).join(", ") : "aucun"}</p>
      <h4>Revenus du réseau ({periode === "mois" ? "ce mois" : periode === "annee" ? "cette année" : "depuis le début"})</h4>
      <p>Création Digital : <b>{shek(t.revenusDigital)}</b> <small>(total encaissé sur les projets reliés)</small></p>
      <p>Abonnements : <b>{shek(t.revenusAbonnements)}</b></p>
      <p>Livraisons partenaires : <b>{shek(t.revenusLivraisons)}</b></p>
      <p>Total : <b>{shek(t.total)}</b></p>
      <p className="tb-note">Trois comptes séparés : la création Digital et les abonnements ne se mélangent jamais avec les livraisons. Les dépenses (essence…) des livraisons restent dans Finances et Statistiques.</p>
      <h4>Par professionnel</h4>
      {t.lignes.map((l) => <p key={l.id} className="tb-note"><b>{l.nom}</b> · {l.formule} · Digital {shek(l.digital)} · abonnement {shek(l.abonnementPeriode)} · livraisons {l.livraisons} ({shek(l.livraisonsEncaisse)}) · 👁 {l.visites} · 💬 {l.clics} · 📅 {l.rdv} · 🔗 {l.partages}</p>)}
    </div>
  );
}

// 25 nov. 2026 (21h42) : rubrique « Livraison partenaire » - réglages, réductions accordées, livraisons, rentabilité par pro
function LivraisonPartenaire({ dossiers, donnees }) {
  const lus = useParamsLivraisonPartenaire();
  const [p, setP] = useState(null);
  const [info, setInfo] = useState("");
  const [periode, setPeriode] = useState("mois");
  useEffect(() => { if (lus && !p) setP(lus); }, [lus]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p || !donnees.demandes || !donnees.mouvements) return <p className="tb-note">Chargement…</p>;
  const auj = aujourdhuiIsrael();
  const bornes = periode === "mois" ? [`${auj.slice(0, 7)}-01`, `${auj.slice(0, 7)}-31`] : periode === "annee" ? [`${auj.slice(0, 4)}-01-01`, `${auj.slice(0, 4)}-12-31`] : ["", "9999-12-31"];
  const b = bilanLivraisonPartenaire({ dossiers, demandes: donnees.demandes, mouvements: donnees.mouvements, params: p, aujourdhui: auj, du: bornes[0], au: bornes[1], encaisseDe, bilan: bilanTrajet });
  const basculer = (f) => setP({ ...p, formules: p.formules.includes(f) ? p.formules.filter((x) => x !== f) : [...p.formules, f] });
  const sauver = async () => {
    try {
      await enregistrerParamsLivraisonPartenaire(p);
      setInfo("✓ Réglages enregistrés");
    } catch {
      setInfo("Enregistrement impossible. Vérifie la connexion.");
    }
  };
  const ph = (x) => (x == null ? "—" : `${x} ₪/h`);
  return (
    <>
      {b.alertes.length > 0 && (
        <div className="pp-bloc">
          <h3>⚠️ Alertes ({b.alertes.length})</h3>
          {b.alertes.map((a, i) => <p key={a.id + i} className="erreur">{String(a.date || "").split("-").reverse().join("/")} · {a.nom} · {a.texte}</p>)}
        </div>
      )}
      <div className="pp-bloc">
        <h3>🤝 Livraison partenaire</h3>
        <div className="tb-actions">
          {[["mois", "Ce mois"], ["annee", "Cette année"], ["tout", "Depuis le début"]].map(([v, l]) => <button key={v} type="button" className={periode === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setPeriode(v)}>{l}</button>)}
        </div>
        <p>Livraisons réalisées : <b>{b.livraisons}</b> · avec avantage : <b>{b.avecAvantage}</b></p>
        <p>Réductions accordées : <b>{shek(b.reductions)}</b></p>
        <p>Encaissé sur ces livraisons : <b>{shek(b.encaisse)}</b> <small>(compté à part des abonnements et du Digital)</small></p>
        <h4>Par professionnel</h4>
        {!b.lignes.length && <p className="tb-note">Aucun professionnel concerné pour l'instant.</p>}
        {b.lignes.map((l) => (
          <p key={l.id} className="tb-note">
            <b>{l.nom}</b> · {libelleFormule(l.formule)} · {l.eligible ? "✅ avantage" : `tarif public (${l.raison.replace(/ : tarif public\.?$/, "")})`}
            <br />{l.livraisons} livraison(s) faite(s){l.aVenir ? ` · ${l.aVenir} à venir` : ""} · réductions {shek(l.reductions)}{l.exceptions ? ` (dont ${l.exceptions} exception${l.exceptions > 1 ? "s" : ""})` : ""} · encaissé {shek(l.encaisse)} · rentabilité réelle {ph(l.gainHeureReel)} · prévue {ph(l.gainHeurePrevu)}
          </p>
        ))}
      </div>
      <div className="pp-bloc">
        <h3>⚙️ Réglages</h3>
        <label className="case"><input type="checkbox" checked={p.actif} onChange={() => setP({ ...p, actif: !p.actif })} /><span>Formule « Livraison partenaire » active</span></label>
        <p className="tb-note">Formules qui ont l'avantage :</p>
        <div className="tb-actions">
          {FORMULES_PRO.map((f) => <label key={f.v} className="case"><input type="checkbox" checked={p.formules.includes(f.v)} onChange={() => basculer(f.v)} /><span>{f.l}</span></label>)}
        </div>
        <p className="tb-note">Avantage partenaire (26 nov. 2026) : une réduction en % sur le tarif public de la livraison, jusqu'à une distance maximum ; au-delà : grille normale.</p>
        <div className="tb-actions" style={{ alignItems: "flex-end" }}>
          <label className="champ"><span>Réduction (%)</span><input type="number" min="0" max="50" value={Math.round((p.pourcentage || 0) * 100)} onChange={(e) => setP({ ...p, version: 2, pourcentage: Number(e.target.value) / 100 })} /></label>
          <label className="champ"><span>Jusqu'à (km)</span><input type="number" min="0.5" step="0.5" value={p.kmMax || 20} onChange={(e) => setP({ ...p, version: 2, kmMax: Number(e.target.value) })} /></label>
        </div>
        <div className="tb-actions">
          <label className="champ"><span>Tarif minimum (₪)</span><input type="number" min="0" value={p.minimum} onChange={(e) => setP({ ...p, minimum: Number(e.target.value) })} /></label>
          <label className="champ"><span>Rentabilité minimum (₪/h)</span><input type="number" min="0" value={p.seuilHeure} onChange={(e) => setP({ ...p, seuilHeure: Number(e.target.value) })} /></label>
        </div>
        <p className="tb-note">Conditions : abonnement actif et à jour · suppléments habituels maintenus · non cumulable avec les promotions et le 💛 Prix ami · aucun volume minimum. Sous la rentabilité minimum, le tarif normal est proposé ; tu peux autoriser la réduction dans le devis.</p>
        <button type="button" className="pp-bouton" onClick={sauver}>Enregistrer</button>
        {info && <p className="tb-note" role="status">{info}</p>}
      </div>
    </>
  );
}

export default function ProsAdmin() {
  const registreClub = useRegistreClub(true);
  const reglagesClub = useReglagesClub();
  const dossiers = useDossiersPros();
  const categories = useCategoriesPros();
  const stats = useStatsPros(true);
  const comptes = useComptesPros(true);
  const rdvs = useTousRdvPros(true);
  const demandes = useCollectionAdmin("demandes", true);
  const mouvements = useCollectionAdmin("mouvements", true);
  const projets = useCollectionAdmin("projetsDigital", true);
  const donnees = useMemo(() => ({ comptes, rdvs, demandes, mouvements, projets }), [comptes, rdvs, demandes, mouvements, projets]);
  const [publie, setPublie] = useState(null);
  // À chaque ouverture : l'annuaire public est remis à jour (badges expirés, métiers cachés) ou vidé si la page est cachée
  const pret = !!(dossiers && categories);
  useEffect(() => {
    if (pret) publierAnnuaire(dossiers, categories).then(setPublie).catch(() => {});
  }, [pret]); // eslint-disable-line react-hooks/exhaustive-deps
  // 3 déc. 2026 (décisions de Rebecca) : droits de chaque espace pro (agenda payant, gestion de la vitrine pour Business,
  // module catalogue) recopiés dans son compte, d'après SA formule et SES modules ; les pages publiques gardent leur formule.
  const pagesPros = usePagesAdmin("pros");
  useEffect(() => {
    if (!pret || !pagesPros) return;
    for (const c of comptes || []) {
      const d = dossiers.find((x) => x.id === c.proId);
      if (!d) continue;
      const page = pagesPros.find((p) => p.proId === c.proId && p.statut === "publiee") || null;
      const droits = droitsEspacePro(d, page);
      if (!memesDroits(c.droits, droits)) setDoc(doc(db, "prosComptes", c.uid), { droits }, { merge: true }).catch(() => {});
    }
    for (const p of pagesPros.filter((x) => x.statut === "publiee")) ecrireDroitsPage(p, dossiers.find((x) => x.id === p.proId)).catch(() => {});
  }, [pret, pagesPros, comptes, dossiers]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vue, setVue] = useState("liste");
  const [ouvert, setOuvert] = useState(null);
  const [filtre, setFiltre] = useState("tous");
  const [ajoutRS, setAjoutRS] = useState("");
  if (!dossiers || !categories) return <p className="tb-note">Chargement…</p>;
  if (ouvert) return <FicheDossier key={ouvert.id} initial={ouvert} categories={categories} dossiers={dossiers} stats={stats} donnees={donnees} onFermer={() => setOuvert(null)} />;
  const auj = aujourdhuiIsrael();
  const alertes = alertesJustificatifs(dossiers, auj);
  // Club Partenaires : nombre de récompenses prêtes à valider (affiché sur l'onglet)
  const nbClub = registreClub && reglagesClub ? analyserClub(dossiers, reglagesClub, registreClub, auj).recompenses.filter((r) => r.statut === "en_attente" && r.pret).length : 0;
  const compte = (s) => dossiers.filter((d) => d.statut === s).length;
  const liste = dossiers.filter((d) => filtre === "tous" || d.statut === filtre || (filtre === "a_traiter" && ["soumis", "en_examen"].includes(d.statut)));
  // 26 nov. 2026 (Rebecca) : ses propres activités ajoutées d'un coup, déjà acceptées, mention « Activité Rebecca Services »
  const manquantes = activitesRSManquantes(dossiers || []);
  const ajouterActivitesRS = async () => {
    setAjoutRS("…");
    const maintenant = Date.now();
    const nouvelles = manquantes.map((a, i) => ({ ...dossierVide(), ...a, id: nouvelIdPro() + i, statut: "accepte", actif: true, creeLeMs: maintenant, majLeMs: maintenant, journal: [{ leMs: maintenant, texte: "Activité Rebecca Services ajoutée" }] }));
    try {
      await enregistrerDossiers([...nouvelles, ...dossiers], categories);
      setAjoutRS(`✓ ${nouvelles.length} fiches ajoutées : ${nouvelles.map((n) => n.nomCommercial).join(", ")}. Ajoute leurs photos et leur logo dans chaque fiche.`);
    } catch {
      setAjoutRS("Enregistrement impossible. Vérifie la connexion.");
    }
  };
  const nouveau = () => setOuvert({ ...dossierVide(), id: nouvelIdPro(), statut: "en_examen", creeLeMs: Date.now(), journal: [{ leMs: Date.now(), texte: "Dossier créé par Rebecca" }] });
  return (
    <section>
      <div className="pp-bloc">
        <h2>✨ Professionnels partenaires</h2>
        <p className="tb-note">{publie && publie.visible ? `Annuaire ouvert au public : ${annuairePublic(dossiers, categories, aujourdhuiIsrael()).length} fiche(s) publiée(s).` : "Annuaire caché du public : aucune fiche n'est publiée (même dans les données). Tu le vois en aperçu ici. Pour l'ouvrir : Réglages → Pages du site → « Annuaire des professionnels partenaires », puis reviens ici."}</p>
        <div className="tb-actions">
          {[["liste", "Dossiers"], ["club", `🤝 Club${nbClub ? ` (${nbClub})` : ""}`], ["reseau", "📊 Réseau"], ["livraison", "🤝 Livraison partenaire"], ["metiers", "Métiers"], ["apercu", "👁 Aperçu annuaire"], ["inscription", "👁 Aperçu inscription"]].map(([v, l]) => (
            <button key={v} type="button" className={vue === v ? "pp-bouton" : "bouton-secondaire"} onClick={() => setVue(v)}>{l}</button>
          ))}
        </div>
      </div>
      {vue === "club" && <ClubPartenairesAdmin dossiers={dossiers} comptes={comptes} categories={categories} />}
      {vue === "metiers" && <Metiers categories={categories} dossiers={dossiers} />}
      {vue === "apercu" && <ProsAnnuaire apercu fichesApercu={annuairePublic(dossiers, categories, aujourdhuiIsrael())} />}
      {vue === "livraison" && <LivraisonPartenaire dossiers={dossiers} donnees={donnees} />}
      {vue === "reseau" && <TableauReseau dossiers={dossiers} categories={categories} stats={stats} donnees={donnees} />}
      {vue === "inscription" && <div className="pp-bloc"><p className="tb-note">Aperçu : ce que voit un professionnel sur rebeccaservices.com/#/pro (n'envoie rien d'ici).</p><ProInscription /></div>}
      {vue === "liste" && (
        <>
          <CandidaturesEnLigne dossiers={dossiers} categories={categories} onOuvrir={(d) => setOuvert(d)} />
          {alertes.length > 0 && (
            <div className="pp-bloc">
              <h3>⚠️ Justificatifs à renouveler</h3>
              {alertes.map((a, i) => <p key={i} className="tb-note">{a.nom} · {a.piece} · {a.etat === "expire" ? "expiré" : "expire"} le {a.expire.split("-").reverse().join("/")}</p>)}
            </div>
          )}
          <div className="pp-bloc">
            <div className="tb-actions">
              <button type="button" className="pp-bouton" onClick={nouveau}>+ Ajouter un professionnel</button>
              {manquantes.length > 0 && <button type="button" className="bouton-secondaire" onClick={ajouterActivitesRS}>✨ Ajouter mes activités ({manquantes.map((a) => a.nomCommercial).join(", ")})</button>}
            </div>
            {ajoutRS && <p className="tb-note" role="status">{ajoutRS}</p>}
            <label className="champ">
              <span>Afficher</span>
              <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
                <option value="tous">Tous ({dossiers.length})</option>
                <option value="a_traiter">À traiter ({compte("soumis") + compte("en_examen")})</option>
                {STATUTS_PRO.map((s) => <option key={s.v} value={s.v}>{s.l} ({compte(s.v)})</option>)}
              </select>
            </label>
            {!liste.length && <p className="tb-note">Aucun professionnel pour l'instant.</p>}
            {liste.map((d) => {
              const pub = fichePublique(d, categories, auj);
              const pourquoi = pub ? "" : raisonHorsAnnuaire(d, categories);
              const st = stats[d.id] || {};
              return (
                <button key={d.id} type="button" className="bouton-secondaire" style={{ display: "block", width: "100%", textAlign: "left", margin: "6px 0" }} onClick={() => setOuvert(d)}>
                  <b>{d.nomCommercial}</b>{d.demo ? " 🧪 démo" : ""}{pub && pub.verifie ? " ✅" : ""}
                  <br />
                  <small>{nomCategorie(categories, d.categorie)} · {d.villes} · {libelleStatutPro(d.statut)} · {libelleFormule(d.formule)}{pub ? " · 🌐 dans l'annuaire" : ` · ⛔ pas dans l'annuaire (${pourquoi})`}{libellesInterets(d.interets).length ? ` · 💡 ${libellesInterets(d.interets).join(", ")}` : ""}{champsEnHebreu(d).length ? (traductionsManquantes({ ...d, traductionFr: { ...(TRADUCTIONS_INITIALES[d.id] || {}), ...d.traductionFr } }).length ? " · 🇮🇱 traduction française à faire" : " · 🇫🇷 traduit") : ""}{st.visites ? ` · 👁 ${st.visites}` : ""}{st.whatsapp ? ` · 💬 ${st.whatsapp}` : ""}{st.rdv ? ` · 📅 ${st.rdv}` : ""}{st.partages ? ` · 🔗 ${st.partages}` : ""}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
