import { useEffect, useMemo, useRef, useState } from "react";
import { champsDepuisVitrine, completerSansEcraser } from "./pricing/recuperationPro.js";
import QRCode from "qrcode";
import "./pages-pro-admin.css";
import PageProVue from "./components/PageProVue.jsx";
import {
  DISPOSITIONS, LIBELLES_COULEURS, COULEURS_PERSO, MAX_GALERIE, TYPES_PHOTO, MAX_PRODUITS, MODELES, POLICES, SECTIONS, STATUTS_PAGE, STATUTS_PREPARATION,
  abonnementDepuisContrat, adresseDepuisNom, adresseUnique, ajouterJournalPage, calculTarif, EXTRAS_DEFAUT, changerModele, compteurEspace, contratDepuisTarif,
  contratEnVigueur, dupliquerPage, enLigne, enMo, erreursPage, libelleStatutPage, lienApercu, lienPage, lienWhatsAppPage, modele, modifsNonPubliees,
  nombrePhotos, normaliserPage, pagePublique, pageVide, poidsPhotos, restaurerVersion, sectionsDePage, sectionsPermises,
  formulePage, modelesPour, offreLancement, pageDepuisFicheResto, appliquerEditionPro,
  adapterTextesMetier, completerPageDepuisFiche, ETAPES_PARCOURS, ETAPES_MANUELLES, nomSection, intituleSection,
} from "./pricing/pagesPro.js";
import { lirePlan } from "./pricing/planPaiement.js";
import { query as requeteFs, where as ouFs, getDocs as lireDocs, updateDoc as majDoc } from "firebase/firestore";
import { fraisCreationMenu, moisMenuLancement, offreLancementMenu, prixMenuLancement, prixMenuMensuel } from "./menusRestosBase.js";
import { useVitrineRestos } from "./vitrineRestosBase.js";
import PlanPaiement from "./components/PlanPaiementPro.jsx";
import EditeurVideos from "./components/EditeurVideos.jsx";
import { lireAbonnement } from "./pricing/pros.js";
import { CATEGORIES_DEFAUT, FORMULES_PRO, dossierVide, etatAbonnement, libelleFormule, normaliserDossier, nouvelIdPro, ajouterJournal } from "./pricing/pros.js";
import { aujourdhuiIsrael, enregistrerDossiers, modifierDossier, useCategoriesPros, useDossiersPros } from "./prosBase.js";
import {
  ajouterPhoto, creerApercu, enregistrerPageAdmin, exporterPages, lirePublique, publierPage, rangerPhotos, restaurerSauvegarde, retirerPage,
  copierLogosVersAnnuaire, supprimerApercu, useGrilleDigitalPro, usePagesAdmin, usePhoto, useVersionsPage, lireContratsSignes, lienSurFicheResto, useEditionPro,
} from "./pagesProBase.js";
import { SITE_OFFICIEL } from "./site.js";
import { DUREES_CALCUL, coutSurDuree, messageProposition, propositionDepuisCalcul, propositionPdf } from "./pricing/propositionCommerciale.js";
import { partagerPdf } from "./pricing/pdfSimple.js";
import { texteContrat, lienSignature, codeSignature, contratASigner, contratProPdf, echeancierCreation, messageContrat, messageSignature, numeroContrat } from "./pricing/contratPro.js";
import { lienWhatsApp } from "./pricing/navigation.js";
import { addDoc, collection, doc as docRef, onSnapshot as ecouter, setDoc as ecrireDoc, serverTimestamp as horodatage } from "firebase/firestore";
import { MAX_MES_MODELES, ajouterMonModele, appliquerMonModele, commeModeleSite, lireMesModeles, modeleDepuisPage } from "./pricing/mesModeles.js";
import { db } from "./firebase.js";

// GENERATEUR DE PAGES PROFESSIONNELLES - espace de Rebecca (lot 1, 27 nov. 2026). Cahier des charges section 9.
// Tout se fait depuis l'iPhone : creer (pro existant ou nouveau client), demonstration privee, contenu, photos,
// produits, modele et disposition, sections, forfait et options (dans le DOSSIER du pro), tarif du client et son
// historique, apercu telephone / tablette / ordinateur, publication, apercu prive, QR code, versions, sauvegarde ZIP.
// Le brouillon s'enregistre tout seul ; la page EN LIGNE ne change que quand Rebecca appuie sur « Publier ».

const fmt = (ms) => (ms ? new Date(ms).toLocaleString("fr-FR", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const COULEUR_STATUT = { attente_elements: "#d9a441", en_creation: "#b9aeb0", brouillon: "#b9aeb0", attente_validation: "#d9a441", publiee: "#5cb85c", suspendue: "#e05a5a", archivee: "#777" };
// 4 déc. 2026 : au centime (122,50 et non 123)
const shekels = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} ₪`; } // 122,50 ₪ (centimes toujours à 2 chiffres)
const telecharger = (blob, nom) => {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
};
const MODULES_BUSINESS = [["agenda", "Agenda et rendez-vous"], ["clients", "Fichier clients"], ["devis", "Devis PDF"], ["paiements", "Paiements et acomptes"], ["rappels", "Rappels automatiques"], ["stats", "Statistiques"], ["catalogue", "Catalogue et commandes"]];

/* ---------- Petits elements ---------- */
function Champ({ label, aide, children }) {
  return <label className="champ pg-champ"><span>{label}</span>{children}{aide && <small className="tb-note">{aide}</small>}</label>;
}
function Texte({ label, valeur, onChange, long = false, max = 300, aide, placeholder, type = "text" }) {
  return (
    <Champ label={label} aide={aide}>
      {long ? <textarea rows={5} maxLength={max} value={valeur || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input type={type} maxLength={max} value={valeur || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </Champ>
  );
}
function Vignette({ id, taille = 72 }) {
  const src = usePhoto(id);
  return src ? <img src={src} alt="" style={{ width: taille, height: taille, objectFit: "cover", borderRadius: 10, flex: "none" }} /> : <div style={{ width: taille, height: taille, borderRadius: 10, background: "#2a2326", flex: "none" }} />;
}
function BoutonPhoto({ label, multiple = false, onFichiers, disabled }) {
  const r = useRef(null);
  return (
    <>
      <button type="button" className="bouton-secondaire" disabled={disabled} onClick={() => r.current && r.current.click()}>{label}</button>
      <input ref={r} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) onFichiers(f); }} />
    </>
  );
}

/* ---------- Compteur d'espace photos (precision de Rebecca, 27 nov. 14h11) ---------- */
function CompteurEspace({ pages }) {
  const c = compteurEspace(pages);
  const [detail, setDetail] = useState(false);
  const couleur = c.alerte >= 95 ? "#e05a5a" : c.alerte >= 85 ? "#e08a3a" : c.alerte >= 70 ? "#d9a441" : "#5cb85c";
  return (
    <div className="pp-bloc">
      <h3 style={{ marginTop: 0 }}>📷 Espace photos (gratuit)</h3>
      <div className="pg-jauge"><div style={{ width: `${Math.min(100, c.pourcent)}%`, background: couleur }} /></div>
      <p className="tb-note"><b>{enMo(c.total)}</b> utilisés sur {enMo(c.budget)} réservés aux photos des pages ({c.pourcent} %) · reste <b>{enMo(c.reste)}</b> · {c.photos} photos.</p>
      {c.alerte > 0 && <p className="erreur" role="alert">⚠️ Seuil de {c.alerte} % atteint. {c.alerte >= 95 ? "Plus de place bientôt : fais une sauvegarde et range les photos inutiles avant d'en ajouter." : "Pense à ranger les photos inutiles. Aucune solution payante ne sera activée sans ton accord."}</p>}
      <p className="tb-note">L'espace gratuit Firebase est de 1 Go pour tout le site : {enMo(c.budget)} sont réservés aux photos des pages, le reste au site (demandes, clients…).</p>
      <button type="button" className="bouton-secondaire" onClick={() => setDetail(!detail)}>{detail ? "Masquer" : "Voir"} le détail par professionnel</button>
      {detail && (
        <table className="pg-table"><thead><tr><th>Professionnel</th><th>Photos</th><th>Espace</th></tr></thead>
          <tbody>{c.parPro.map((x) => <tr key={x.proId || x.nom}><td>{x.nom}{x.pages > 1 ? ` (${x.pages} pages)` : ""}</td><td>{x.photos}</td><td>{enMo(x.octets)}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

// Un restaurant n'a pas de dossier Digital : sa page a toujours les sections d'un restaurant (lot R1)
const DOSSIER_RESTO = { id: "", statut: "accepte", formule: "restaurant", modules: [], nomCommercial: "" };

/* ---------- Creation d'une page de restaurant (Admin Restaurants, lot R1) ---------- */
function NouvellePageResto({ fiches, pages, onCree, onAnnuler }) {
  const [ficheId, setFicheId] = useState("");
  const [nom, setNom] = useState("");
  const [demo, setDemo] = useState(false);
  const [modeleId, setModeleId] = useState("r-sushi");
  const [info, setInfo] = useState("");
  const [enCours, setEnCours] = useState(false);
  const avecPage = new Set((pages || []).map((p) => p.restoId).filter(Boolean));
  const creer = async () => {
    const fiche = (fiches || []).find((f) => f.id === ficheId);
    if (!fiche && !nom.trim()) return setInfo("Choisis le restaurant, ou écris le nom d'un nouveau restaurant.");
    setEnCours(true);
    try {
      let page = pageDepuisFicheResto(fiche || { nom: nom.trim() }, modeleId);
      page = ajouterJournalPage({ ...page, demo, adresse: adresseUnique(page.adresse, pages, page.id), sections: sectionsDePage([], "restaurant", []).map(({ id, actif }) => ({ id, actif })) }, demo ? "Page de démonstration créée" : "Page créée");
      await enregistrerPageAdmin(page);
      onCree(page.id);
    } catch (e) { setInfo("Création impossible : " + (e && e.message ? e.message : "vérifie la connexion.")); }
    return setEnCours(false);
  };
  return (
    <div className="pp-bloc">
      <h3 style={{ marginTop: 0 }}>Nouvelle page de restaurant</h3>
      <Champ label="Restaurant de ta liste « Restaurants visibles sur le site »" aide="Le logo, les photos, la carte en ligne et le menu PDF de sa fiche sont repris tels quels (rien n'est recopié).">
        <select value={ficheId} onChange={(e) => setFicheId(e.target.value)}>
          <option value="">Nouveau restaurant (pas encore de fiche)</option>
          {(fiches || []).map((f) => <option key={f.id} value={f.id}>{f.nom}{avecPage.has(f.id) ? " · a déjà une page" : ""}</option>)}
        </select>
      </Champ>
      {!ficheId && <Texte label="Nom du restaurant" valeur={nom} max={80} onChange={setNom} />}
      <label className="pg-case"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /><span>Page de <b>démonstration</b> (privée, pour la présenter avant la signature)</span></label>
      <div className="pg-modeles">
        {modelesPour("restos").map((m) => (
          <button key={m.id} type="button" className={`pg-modele ${modeleId === m.id ? "actif" : ""}`} onClick={() => setModeleId(m.id)}><MiniModele m={m} /><b>{m.nom}</b><small>{m.pour}</small></button>
        ))}
      </div>
      {info && <p className="erreur" role="alert">{info}</p>}
      <div className="tb-actions"><button type="button" className="pp-bouton" disabled={enCours} onClick={creer}>{enCours ? "Création…" : "Créer la page"}</button><button type="button" className="bouton-secondaire" onClick={onAnnuler}>Annuler</button></div>
    </div>
  );
}

/* ---------- Creation d'une page ---------- */
function NouvellePage({ dossiers, categories, pages, onCree, onAnnuler, proDepart = "" }) {
  const [etape, setEtape] = useState(1);
  const [proId, setProId] = useState(proDepart);
  const [nouveau, setNouveau] = useState(false);
  const [f, setF] = useState({ nomCommercial: "", categorie: "", villes: "", whatsapp: "", formule: "vitrine", instagram: "" });
  const [demo, setDemo] = useState(false);
  const [modeleId, setModeleId] = useState("boutique");
  const [info, setInfo] = useState("");
  const [enCours, setEnCours] = useState(false);
  const tries = useMemo(() => [...(dossiers || [])].filter((d) => d.statut !== "refuse").sort((a, b) => a.nomCommercial.localeCompare(b.nomCommercial, "fr")), [dossiers]);
  const avecPage = new Set((pages || []).map((p) => p.proId));
  const suivant = () => {
    if (!nouveau && !proId) return setInfo("Choisis le professionnel, ou « Nouveau client ».");
    if (nouveau && (!f.nomCommercial.trim() || !f.categorie || String(f.whatsapp).replace(/\D/g, "").length < 9)) return setInfo("Nom commercial, métier et numéro WhatsApp sont obligatoires.");
    setInfo("");
    return setEtape(2);
  };
  const creer = async () => {
    setEnCours(true);
    try {
      let dossier = (dossiers || []).find((d) => d.id === proId);
      if (nouveau) {
        // Nouveau client ajoute par Rebecca : dossier en « brouillon » (invisible dans l'annuaire, aucun abonnement)
        dossier = normaliserDossier(ajouterJournal({ ...dossierVide(), ...f, id: nouvelIdPro(), statut: "brouillon", source: "admin", telephone: f.whatsapp, creeLeMs: Date.now(), majLeMs: Date.now() }, demo ? "Créé depuis le générateur de pages (démonstration)" : "Créé depuis le générateur de pages"));
        await enregistrerDossiers([...(dossiers || []), dossier], categories);
      }
      let page = pageVide(dossier, modeleId);
      page = { ...page, demo, adresse: adresseUnique(page.adresse || adresseDepuisNom(dossier.nomCommercial), pages, page.id), sections: sectionsDePage([], dossier.formule, dossier.modules).map(({ id, actif }) => ({ id, actif })) };
      page = ajouterJournalPage(page, demo ? "Page de démonstration créée" : "Page créée");
      await enregistrerPageAdmin(page);
      onCree(page.id);
    } catch (e) {
      setInfo("Création impossible : " + (e && e.message ? e.message : "vérifie la connexion."));
    }
    setEnCours(false);
  };
  return (
    <div className="pp-bloc">
      <h3 style={{ marginTop: 0 }}>Nouvelle page · étape {etape} sur 2</h3>
      {etape === 1 && (
        <>
          <div className="tb-actions">
            <button type="button" className={!nouveau ? "pp-bouton" : "bouton-secondaire"} onClick={() => setNouveau(false)}>Client déjà inscrit</button>
            <button type="button" className={nouveau ? "pp-bouton" : "bouton-secondaire"} onClick={() => setNouveau(true)}>+ Nouveau client</button>
          </div>
          {!nouveau ? (
            <Champ label="Professionnel" aide="Sa formule et ses options sont lues dans son dossier de l'annuaire.">
              <select value={proId} onChange={(e) => setProId(e.target.value)}>
                <option value="">Choisir…</option>
                {tries.map((d) => <option key={d.id} value={d.id}>{d.nomCommercial} · {libelleFormule(d.formule)}{avecPage.has(d.id) ? " · a déjà une page" : ""}</option>)}
              </select>
            </Champ>
          ) : (
            <>
              <Texte label="Nom commercial" valeur={f.nomCommercial} max={80} onChange={(v) => setF({ ...f, nomCommercial: v })} />
              <Champ label="Métier"><select value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })}><option value="">Choisir…</option>{(categories || CATEGORIES_DEFAUT).map((c) => <option key={c.id} value={c.id}>{c.icone} {c.nom}</option>)}</select></Champ>
              <Texte label="Ville(s)" valeur={f.villes} max={200} onChange={(v) => setF({ ...f, villes: v })} />
              <Texte label="Numéro WhatsApp" type="tel" valeur={f.whatsapp} max={20} onChange={(v) => setF({ ...f, whatsapp: v })} />
              <Texte label="Instagram (facultatif)" valeur={f.instagram} max={120} placeholder="@compte" onChange={(v) => setF({ ...f, instagram: v })} />
              <Champ label="Formule"><select value={f.formule} onChange={(e) => setF({ ...f, formule: e.target.value })}>{FORMULES_PRO.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></Champ>
              <p className="tb-note">Le client est ajouté à tes professionnels en « brouillon » : il n'apparaît pas dans l'annuaire tant que tu ne l'acceptes pas.</p>
            </>
          )}
          <label className="pg-case"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /><span>Page de <b>démonstration</b> (privée, pour présenter avant signature ; aucun abonnement)</span></label>
          {info && <p className="erreur" role="alert">{info}</p>}
          <div className="tb-actions"><button type="button" className="pp-bouton" onClick={suivant}>Suivant : le modèle</button><button type="button" className="bouton-secondaire" onClick={onAnnuler}>Annuler</button></div>
        </>
      )}
      {etape === 2 && (
        <>
          <p className="tb-note">Tu pourras changer de modèle plus tard sans perdre les textes ni les photos.</p>
          <div className="pg-modeles">
            {MODELES.map((m) => (
              <button key={m.id} type="button" className={`pg-modele ${modeleId === m.id ? "actif" : ""}`} onClick={() => setModeleId(m.id)}>
                <MiniModele m={m} />
                <b>{m.nom}</b><small>{m.pour}</small>
              </button>
            ))}
          </div>
          {info && <p className="erreur" role="alert">{info}</p>}
          <div className="tb-actions"><button type="button" className="pp-bouton" disabled={enCours} onClick={creer}>{enCours ? "Création…" : "Créer la page"}</button><button type="button" className="bouton-secondaire" onClick={() => setEtape(1)}>Retour</button></div>
        </>
      )}
    </div>
  );
}
// Miniature dessinee du modele (structure reelle de son en-tete, pas une simple pastille de couleur)
// Lot 4 (3 déc. 2026) : mes modèles = styles enregistrés par Rebecca (admin/mesModelesPages, Rebecca seule)
function MesModeles({ page, setPage }) {
  const [liste, setListe] = useState(null);
  const [info, setInfo] = useState("");
  useEffect(() => ecouter(docRef(db, "admin", "mesModelesPages"), (s) => setListe(lireMesModeles(s.exists() ? s.data().json : "[]")), () => setListe([])), []);
  const ecrire = (l) => ecrireDoc(docRef(db, "admin", "mesModelesPages"), { json: JSON.stringify(l), majLe: horodatage() });
  const enregistrer = async () => {
    const nom = window.prompt ? window.prompt("Nom de ce modèle (ex. Rose et or pour les ongleries)", "") : "";
    if (!nom || !nom.trim()) return;
    const existe = (liste || []).some((m) => m.nom.toLowerCase() === nom.trim().toLowerCase());
    if (existe && !window.confirm(`Un modèle « ${nom.trim()} » existe déjà : le remplacer ?`)) return;
    try { await ecrire(ajouterMonModele(liste || [], modeleDepuisPage(page, nom.trim()))); setInfo(`✓ Modèle « ${nom.trim()} » enregistré.`); } catch (x) { setInfo("Enregistrement impossible : vérifie la connexion."); }
  };
  const appliquer = (m) => { if (window.confirm(`Appliquer ton modèle « ${m.nom} » ? Couleurs, polices et disposition seront remplacées (textes et photos gardés).`)) setPage((p) => appliquerMonModele(p, m)); };
  const supprimer = async (m) => {
    if (!window.confirm(`Supprimer ton modèle « ${m.nom} » ? Les pages qui l'utilisent gardent leur style.`)) return;
    try { await ecrire((liste || []).filter((x) => x.id !== m.id)); } catch (x) { setInfo("Suppression impossible."); }
  };
  return (
    <>
      <h4>Mes modèles</h4>
      {liste === null ? <p className="tb-note">Chargement…</p> : !liste.length ? <p className="tb-note">Aucun modèle enregistré. Règle un style qui te plaît, puis « Enregistrer comme mon modèle ».</p> : (
        <div className="pg-modeles">
          {liste.map((m) => (
            <div key={m.id} style={{ display: "grid", gap: 4 }}>
              <button type="button" className="pg-modele" onClick={() => appliquer(m)}><MiniModele m={commeModeleSite(m)} /><b>{m.nom}</b></button>
              <button type="button" className="bouton-secondaire" onClick={() => supprimer(m)}>Supprimer</button>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="pp-bouton" onClick={enregistrer} disabled={(liste || []).length >= MAX_MES_MODELES}>💾 Enregistrer comme mon modèle</button>
      {info && <p className="tb-note" role="status">{info}</p>}
    </>
  );
}

function MiniModele({ m }) {
  const c = m.couleurs;
  const e = m.disposition.entete;
  const photo = <div style={{ background: `linear-gradient(135deg, ${c.accent2}, ${c.doux})`, borderRadius: e === "centre" ? 6 : 0 }} />;
  const ligne = (w, h = 5, col = c.texte) => <div style={{ width: w, height: h, background: col, borderRadius: 2, opacity: 0.85 }} />;
  const texte = <div style={{ display: "grid", gap: 4, alignContent: "center", justifyItems: e === "centre" ? "center" : "start", padding: 6 }}>{ligne("70%", e === "magazine" ? 12 : 7)}{ligne("50%", 4, c.doux)}<div style={{ width: 34, height: 9, background: c.accent, borderRadius: m.disposition.boutons === "pilule" ? 9 : 1 }} /></div>;
  const grilles = { plein: { gridTemplate: "1fr / 1fr" }, partage: { gridTemplate: "1fr / 1fr 1fr" }, centre: { gridTemplate: "auto 1fr / 1fr" }, bandeau: { gridTemplate: "auto 1fr / 1fr" }, magazine: { gridTemplate: "1fr / 2fr 1fr" } };
  return (
    <div className="pg-mini" style={{ background: e === "bandeau" ? c.accent : c.fond, ...grilles[e] }}>
      {e === "plein" ? <div style={{ position: "relative", background: `linear-gradient(180deg, ${c.accent2}, ${c.doux})` }}><div style={{ position: "absolute", bottom: 0, left: 0, right: 0 }}>{texte}</div></div>
        : e === "partage" ? <>{texte}{photo}</>
          : e === "magazine" ? <>{texte}{photo}</>
            : <>{texte}<div style={{ padding: "0 8px 8px", display: "grid" }}>{photo}</div></>}
    </div>
  );
}

/* ---------- Apercu (telephone, tablette, ordinateur) ---------- */
function Apercu({ page, dossier, onFermer }) {
  const [largeur, setLargeur] = useState(390);
  const zone = useRef(null);
  const [place, setPlace] = useState(360);
  useEffect(() => {
    const t = () => setPlace(zone.current ? zone.current.clientWidth : 360);
    t();
    window.addEventListener("resize", t);
    return () => window.removeEventListener("resize", t);
  }, []);
  const echelle = Math.min(1, place / largeur);
  const pub = useMemo(() => pagePublique(page, dossier), [page, dossier]);
  return (
    <div className="pg-apercu" role="dialog" aria-modal="true">
      <div className="pg-apercu-barre">
        <button type="button" className="pp-bouton" onClick={onFermer}>← Retour</button>
        {[[390, "📱 Téléphone"], [820, "Tablette"], [1280, "💻 Ordinateur"]].map(([l, t]) => <button key={l} type="button" className={largeur === l ? "pp-bouton" : "bouton-secondaire"} onClick={() => setLargeur(l)}>{t}</button>)}
      </div>
      <p className="tb-note pg-apercu-note">Aperçu seulement : ton brouillon est enregistré automatiquement, rien n'est publié.</p>
      <div className="pg-apercu-zone" ref={zone}>
        <div style={{ width: largeur, transform: `scale(${echelle})`, transformOrigin: "top left", height: 0 }}>
          <div className="pg-apercu-cadre" style={{ width: largeur }}><PageProVue page={pub} largeur={largeur} apercu /></div>
        </div>
      </div>
      <button type="button" className="pg-apercu-retour" onClick={onFermer}>← Retour à l'édition</button>
    </div>
  );
}

/* ---------- Editeur ---------- */
const ONGLETS = [["contenu", "Contenu"], ["photos", "Photos"], ["produits", "Produits"], ["style", "Style"], ["sections", "Sections"], ["forfait", "Forfait et tarif"], ["publier", "Publier"]];

function Editeur({ pageInitiale, pages, dossiers, categories, grille, onRetour, univers = "pros", ongletDepart = "contenu" }) {
  const [page, setPageBrut] = useState(pageInitiale);
  const [onglet, setOnglet] = useState(ongletDepart);
  const [typeAjout, setTypeAjout] = useState("prestation"); // 4 déc. 2026 : type des photos ajoutées à la galerie
  const [etat, setEtat] = useState("ok");
  const [info, setInfo] = useState("");
  const [voir, setVoir] = useState(false);
  const versions = useVersionsPage(page.id, page.type);
  const resto = page.type === "restaurant";
  const dossier = resto ? DOSSIER_RESTO : (dossiers || []).find((d) => d.id === page.proId) || null;
  const formule = formulePage(page, dossier);
  const modules = dossier ? dossier.modules : [];
  const minuteur = useRef(null);
  const derniere = useRef(page);
  const base = useRef(pageInitiale.majLeMs); // version de la page chargée ou enregistrée en dernier (anti-écrasement)
  // 3 déc. 2026 : ce que le pro (Business) a modifié lui-même dans son espace est repris ici avant toute republication
  const editionPro = useEditionPro(page.type === "pro" ? page.proId : "");
  const reprise = useRef(false);
  useEffect(() => {
    if (reprise.current || !editionPro || !(Number(editionPro.majLeMs) > Number(page.publieeLeMs || 0))) return;
    reprise.current = true;
    setPage((p) => ajouterJournalPage(appliquerEditionPro(p, editionPro.edition), `Modifications du professionnel reprises (${new Date(editionPro.majLeMs).toLocaleString("fr-FR", { timeZone: "Asia/Jerusalem" })})`));
    setInfo("Le professionnel a modifié sa vitrine lui-même : ses changements sont repris dans ce brouillon.");
  }, [editionPro]); // eslint-disable-line react-hooks/exhaustive-deps
  const conflit = useRef(false);
  const sauver = async (p) => {
    if (conflit.current) throw new Error("CONFLIT");
    try {
      await enregistrerPageAdmin(p, base.current);
      base.current = p.majLeMs;
    } catch (e) {
      if (e && e.message === "CONFLIT") conflit.current = true;
      throw e;
    }
  };
  const etatErreur = (e) => setEtat(e && e.message === "CONFLIT" ? "conflit" : "erreur");
  // Enregistrement automatique du BROUILLON (la page en ligne ne bouge pas)
  const setPage = (fn) => {
    setPageBrut((avant) => {
      const p = { ...(typeof fn === "function" ? fn(avant) : fn), majLeMs: Date.now() };
      derniere.current = p;
      setEtat("modif");
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => {
        setEtat("enreg");
        sauver(derniere.current).then(() => setEtat("ok"), etatErreur);
      }, 1200);
      return p;
    });
  };
  useEffect(() => () => { clearTimeout(minuteur.current); if (derniere.current !== pageInitiale) sauver(derniere.current).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const maj = (cle) => (v) => setPage((p) => ({ ...p, [cle]: v }));
  const majDossier = async (patch, journal, siVide = []) => {
    if (!dossier) return;
    await modifierDossier(dossier.id, patch, journal, categories, { siVide }); // version du serveur : rien d'autre n'est écrasé
  };

  /* photos */
  const [envoi, setEnvoi] = useState("");
  const envoyer = async (fichiers, type, placer) => {
    const ok = [];
    for (let i = 0; i < fichiers.length; i++) {
      setEnvoi(`Photo ${i + 1} sur ${fichiers.length}…`);
      try { ok.push(await ajouterPhoto(fichiers[i], page.id, type)); } catch (e) { setInfo(`Une photo n'a pas pu être ajoutée : ${e.message}`); }
    }
    setEnvoi("");
    if (ok.length) setPage((p) => placer({ ...p, photosInfo: { ...p.photosInfo, ...Object.fromEntries(ok.map((x) => [x.id, x.octets])) } }, ok.map((x) => x.id)));
  };
  const menage = async () => {
    const publiee = enLigne(page) ? await lirePublique(page.adresse).catch(() => null) : null;
    const p = await rangerPhotos(derniere.current, versions, publiee);
    if (p !== derniere.current) setPage(p);
  };

  const enregistrerMaintenant = async () => {
    clearTimeout(minuteur.current);
    setEtat("enreg");
    try { await sauver(derniere.current); setEtat("ok"); } catch (e) { etatErreur(e); if (e && e.message === "CONFLIT") throw new Error("cette page a été modifiée sur un autre appareil. Reviens à « Mes pages » et rouvre-la."); }
  };
  const libelleEtat = { ok: "✓ Brouillon enregistré", modif: "Modification…", enreg: "Enregistrement…", erreur: "⚠️ Pas enregistré (connexion)", conflit: "⚠️ Modifiée sur un autre appareil : rouvre la page (rien n'a été écrasé)" }[etat];
  const permises = sectionsPermises(formule, modules);

  return (
    <div className="pg-editeur">
      <div className="pg-entete-editeur">
        <button type="button" className="bouton-secondaire" onClick={async () => { await enregistrerMaintenant().catch(() => {}); onRetour(); }}>‹ Mes pages</button>
        <div style={{ minWidth: 0 }}>
          <b className="pg-titre-page">{page.nom || "Sans nom"}</b>
          <small style={{ color: COULEUR_STATUT[page.statut] }}>● {libelleStatutPage(page.statut)}{page.demo ? " · démonstration" : ""}{modifsNonPubliees(page) ? " · modifications non publiées" : ""}</small>
        </div>
        <button type="button" className="pp-bouton pg-bouton-voir" onClick={() => setVoir(true)}>👁 Aperçu</button>
      </div>
      <p className="tb-note" style={{ margin: "4px 0 8px" }}>{libelleEtat}{resto ? " · restaurant partenaire" : dossier ? ` · ${dossier.nomCommercial} · formule ${libelleFormule(formule)}` : " · ⚠️ dossier du pro introuvable"}</p>
      <div className="pg-onglets">{ONGLETS.map(([v, l]) => <button key={v} type="button" className={onglet === v ? "actif" : ""} onClick={() => setOnglet(v)}>{resto && v === "forfait" ? "Offre et tarif" : l}</button>)}</div>
      {info && <p className="erreur" role="alert" onClick={() => setInfo("")}>{info}</p>}
      {envoi && <p className="tb-note">⏳ {envoi}</p>}

      {onglet === "contenu" && !resto && dossier && <SyncFiche page={page} setPage={setPage} dossier={dossier} />}
      {onglet === "contenu" && (
        <div className="pp-bloc">
          <Champ label="Étape de la page"><select value={STATUTS_PREPARATION.includes(page.statut) ? page.statut : ""} disabled={!STATUTS_PREPARATION.includes(page.statut)} onChange={(e) => setPage((p) => ajouterJournalPage({ ...p, statut: e.target.value }, `Étape : ${libelleStatutPage(e.target.value)}`))}>
            {!STATUTS_PREPARATION.includes(page.statut) && <option value="">{libelleStatutPage(page.statut)} (voir l'onglet Publier)</option>}
            {STATUTS_PAGE.filter((s) => STATUTS_PREPARATION.includes(s.v)).map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
          </select></Champ>
          <Texte label="Nom commercial" valeur={page.nom} max={80} onChange={maj("nom")} />
          <Texte label="Catégorie / spécialité" valeur={page.specialite} max={80} placeholder="Ex. Boutique de mode femme" onChange={maj("specialite")} />
          {resto && <Texte label="Cacherout (si applicable)" valeur={page.cacherout} max={120} placeholder="Ex. Cacher – Rabbanout Netanya" onChange={maj("cacherout")} />}
          {resto && (
            <div className="pp-bloc" style={{ background: "#120f11" }}>
              <b>Commande (combinables)</b>
              <Texte label="A · Lien vers son site de commande" valeur={page.lienCommande} max={300} placeholder="https://…" aide="Le bouton envoie le client sur le site du restaurant (ex. Ohi Sushi)." onChange={maj("lienCommande")} />
              <Texte label="Texte de ce bouton" valeur={page.boutonCommande} max={60} onChange={maj("boutonCommande")} />
              <label className="pg-case"><input type="checkbox" checked={page.carteEnLigne} onChange={(e) => maj("carteEnLigne")(e.target.checked)} /> B · Afficher la carte en ligne de sa fiche (commande envoyée au restaurant sur WhatsApp)</label>
              <Texte label="C · Lien du menu PDF" valeur={page.menuPdf} max={300} placeholder="https://…" aide="Les photos du menu et la carte en ligne se gèrent dans « Restaurants visibles sur le site » : la page les reprend toute seule." onChange={maj("menuPdf")} />
            </div>
          )}
          <Texte label="Phrase d'accroche" valeur={page.accroche} max={160} onChange={maj("accroche")} />
          <Texte label="Présentation de l'entreprise" long max={2000} valeur={page.presentation} onChange={maj("presentation")} />
          {permises.includes("tarifs") && <Texte label="Tarifs (facultatif)" long max={1500} valeur={page.tarifsTexte} aide="Laisse vide pour ne pas afficher de tarifs." onChange={maj("tarifsTexte")} />}
          <Texte label="Horaires" long max={600} valeur={page.horaires} placeholder={"Dim-jeu : 10h-19h\nVendredi : 9h-13h"} onChange={maj("horaires")} />
          <Texte label="Adresse (facultatif)" valeur={page.adressePostale} max={200} onChange={maj("adressePostale")} />
          <Texte label="Zone d'intervention" valeur={page.zone} max={300} onChange={maj("zone")} />
          <Texte label="Téléphone" type="tel" valeur={page.telephone} max={20} onChange={maj("telephone")} />
          <Texte label="WhatsApp" type="tel" valeur={page.whatsapp} max={20} onChange={maj("whatsapp")} />
          <Texte label="Message WhatsApp prérempli" long max={300} valeur={page.messageWhatsApp} placeholder={`Bonjour ${page.nom}, je vous contacte depuis votre page sur Rebecca Services.`} onChange={maj("messageWhatsApp")} />
          <Texte label="Texte du bouton WhatsApp" valeur={page.boutonWhatsApp} max={60} onChange={maj("boutonWhatsApp")} />
          <Texte label="Instagram" valeur={page.instagram} max={120} placeholder="@compte" onChange={maj("instagram")} />
          <Texte label="Texte du bouton Instagram" valeur={page.boutonInstagram} max={60} onChange={maj("boutonInstagram")} />
          <Texte label="Facebook" valeur={page.facebook} max={200} onChange={maj("facebook")} />
          <Texte label="TikTok" valeur={page.tiktok} max={120} onChange={maj("tiktok")} />
          <Texte label="Site web" valeur={page.siteWeb} max={200} onChange={maj("siteWeb")} />
          <AutresLiens liens={page.autresLiens} onChange={maj("autresLiens")} />
          {permises.includes("livraison") && <Texte label="Livraison, retrait et délais" long max={1200} valeur={page.livraison} onChange={maj("livraison")} />}
          {permises.includes("reservation") && <Texte label="Lien de réservation en ligne (facultatif)" valeur={page.lienRdv} max={300} placeholder="https://…" aide="Sans lien, le bouton propose un rendez-vous sur WhatsApp." onChange={maj("lienRdv")} />}
          {permises.includes("infos") && <Texte label="Informations complémentaires" long max={1500} valeur={page.infos} onChange={maj("infos")} />}
          {permises.includes("avis") && <Avis avis={page.avis} onChange={maj("avis")} />}
          <Texte label="Note privée (jamais affichée)" long max={1000} valeur={page.notePrivee} onChange={maj("notePrivee")} />
        </div>
      )}

      {onglet === "photos" && (
        <div className="pp-bloc">
          {!permises.includes("galerie") && <p className="erreur">La formule {libelleFormule(formule)} n'affiche pas de photos. Elles sont gardées et s'afficheront si le client passe en Vitrine ou Business.</p>}
          <p className="tb-note">{nombrePhotos(page)} photos · {enMo(poidsPhotos(page))} pour cette page. Les photos de l'iPhone sont réduites avant l'envoi (nettes sur téléphone et tablette).</p>
          <h4>Logo</h4>
          <div className="pg-ligne">{page.logo && <Vignette id={page.logo} />}<BoutonPhoto label={page.logo ? "Remplacer" : "Ajouter le logo"} onFichiers={(f) => envoyer(f.slice(0, 1), "logo", (p, ids) => ({ ...p, logo: ids[0] }))} />{page.logo && <button type="button" className="bouton-secondaire" onClick={() => { setPage((p) => ({ ...p, logo: "" })); setTimeout(menage, 1500); }}>Retirer</button>}</div>
          <h4>Photo de couverture</h4>
          <div className="pg-ligne">{page.couverture && <Vignette id={page.couverture} taille={110} />}<BoutonPhoto label={page.couverture ? "Remplacer" : "Ajouter la couverture"} onFichiers={(f) => envoyer(f.slice(0, 1), "photo", (p, ids) => ({ ...p, couverture: ids[0] }))} />{page.couverture && <button type="button" className="bouton-secondaire" onClick={() => { setPage((p) => ({ ...p, couverture: "" })); setTimeout(menage, 1500); }}>Retirer</button>}</div>
          <h4>Galerie ({page.galerie.length} / {MAX_GALERIE})</h4>
          <p className="tb-note">Choisis d'abord le type des photos que tu ajoutes : sur la page, elles sont rangées toutes seules par rubrique (réalisations, avant / après, promotions, tarifs, actualités). Les affiches ne sont jamais recadrées.</p>
          <div className="pg-ligne">
            <select value={typeAjout} onChange={(e) => setTypeAjout(e.target.value)} aria-label="Type des photos ajoutées">{TYPES_PHOTO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
            <BoutonPhoto label="+ Ajouter des photos" multiple disabled={page.galerie.length >= MAX_GALERIE} onFichiers={(f) => envoyer(f.slice(0, MAX_GALERIE - page.galerie.length), "photo", (p, ids) => ({ ...p, galerie: [...p.galerie, ...ids.map((photo) => ({ photo, legende: "", type: typeAjout }))].slice(0, MAX_GALERIE) }))} />
          </div>
          {page.galerie.map((g, i) => (
            <div key={g.photo} className="pg-item">
              <Vignette id={g.photo} />
              <div className="pg-item-int">
                <select value={g.type || "prestation"} aria-label="Type de la photo" onChange={(e) => setPage((p) => ({ ...p, galerie: p.galerie.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)) }))}>{TYPES_PHOTO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
                <input value={g.legende} maxLength={120} placeholder={g.type === "avantapres" ? "Légende : ex. « Avant » ou « Après — pose gel »" : "Légende (facultatif)"} onChange={(e) => setPage((p) => ({ ...p, galerie: p.galerie.map((x, j) => (j === i ? { ...x, legende: e.target.value } : x)) }))} />
                <div className="tb-actions">
                  <button type="button" className="bouton-secondaire" disabled={i === 0} onClick={() => setPage((p) => { const l = [...p.galerie]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; return { ...p, galerie: l }; })}>↑</button>
                  <button type="button" className="bouton-secondaire" disabled={i === page.galerie.length - 1} onClick={() => setPage((p) => { const l = [...p.galerie]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; return { ...p, galerie: l }; })}>↓</button>
                  <BoutonPhoto label="Remplacer" onFichiers={(f) => envoyer(f.slice(0, 1), "photo", (p, ids) => ({ ...p, galerie: p.galerie.map((x, j) => (j === i ? { ...x, photo: ids[0] } : x)) }))} />
                  <button type="button" className="bouton-secondaire" onClick={() => { setPage((p) => ({ ...p, galerie: p.galerie.filter((_, j) => j !== i) })); setTimeout(menage, 1500); }}>Supprimer</button>
                </div>
              </div>
            </div>
          ))}
          <EditeurVideos page={page} setPage={setPage} />
        </div>
      )}

      {onglet === "produits" && (
        <div className="pp-bloc">
          {!permises.includes("produits") && <p className="erreur">La formule {libelleFormule(formule)} n'affiche pas les produits. Ils sont gardés pour plus tard.</p>}
          <p className="tb-note">Produits et prestations ({page.produits.length} / {MAX_PRODUITS}). Le prix est facultatif. Chaque produit a son bouton « Demander sur WhatsApp ».</p>
          <div className="tb-actions">
            <button type="button" className="pp-bouton" disabled={page.produits.length >= MAX_PRODUITS} onClick={() => setPage((p) => ({ ...p, produits: [...p.produits, { nom: "Nouveau produit", prix: "", description: "", photo: "" }] }))}>+ Ajouter un produit</button>
            <BoutonPhoto label="+ Plusieurs produits d'un coup (une photo = un produit)" multiple disabled={page.produits.length >= MAX_PRODUITS} onFichiers={(f) => envoyer(f.slice(0, MAX_PRODUITS - page.produits.length), "photo", (p, ids) => ({ ...p, produits: [...p.produits, ...ids.map((photo, k) => ({ nom: `Article ${p.produits.length + k + 1}`, prix: "", description: "", photo }))] }))} />
          </div>
          {page.produits.map((x, i) => {
            const majP = (patch) => setPage((p) => ({ ...p, produits: p.produits.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
            return (
              <div key={i} className="pg-item">
                {x.photo ? <Vignette id={x.photo} /> : <div className="pg-sans-photo">Pas de photo</div>}
                <div className="pg-item-int">
                  <input value={x.nom} maxLength={80} placeholder="Nom" onChange={(e) => majP({ nom: e.target.value })} />
                  <input value={x.prix} maxLength={40} placeholder="Prix (facultatif, ex. 120 ₪)" onChange={(e) => majP({ prix: e.target.value })} />
                  <textarea rows={2} value={x.description} maxLength={400} placeholder="Description (facultatif)" onChange={(e) => majP({ description: e.target.value })} />
                  <div className="tb-actions">
                    <button type="button" className="bouton-secondaire" disabled={i === 0} onClick={() => setPage((p) => { const l = [...p.produits]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; return { ...p, produits: l }; })}>↑</button>
                    <button type="button" className="bouton-secondaire" disabled={i === page.produits.length - 1} onClick={() => setPage((p) => { const l = [...p.produits]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; return { ...p, produits: l }; })}>↓</button>
                    <BoutonPhoto label={x.photo ? "Changer la photo" : "Photo"} onFichiers={(f) => envoyer(f.slice(0, 1), "photo", (p, ids) => ({ ...p, produits: p.produits.map((y, j) => (j === i ? { ...y, photo: ids[0] } : y)) }))} />
                    <button type="button" className="bouton-secondaire" onClick={() => { setPage((p) => ({ ...p, produits: p.produits.filter((_, j) => j !== i) })); setTimeout(menage, 1500); }}>Supprimer</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onglet === "style" && (
        <div className="pp-bloc">
          <h4 style={{ marginTop: 0 }}>Modèle</h4>
          <p className="tb-note">Changer de modèle remplace seulement les couleurs, les polices et la disposition : textes et photos restent.</p>
          <div className="pg-modeles">
            {modelesPour(univers).map((m) => (
              <button key={m.id} type="button" className={`pg-modele ${page.modele === m.id ? "actif" : ""}`} onClick={() => { if (m.id === page.modele || window.confirm(`Passer au modèle « ${m.nom} » ? Tes couleurs et ta disposition actuelles seront remplacées (textes et photos gardés).`)) setPage((p) => changerModele(p, m.id)); }}>
                <MiniModele m={m} /><b>{m.nom}</b>
              </button>
            ))}
          </div>
          <h4>Couleurs du professionnel</h4>
          <div className="pg-couleurs">
            {Object.keys(LIBELLES_COULEURS).map((k) => (
              <div key={k} className="pg-couleur">
                <input type="color" value={page.couleurs[k]} aria-label={LIBELLES_COULEURS[k]} onChange={(e) => setPage((p) => ({ ...p, couleurs: { ...p.couleurs, [k]: e.target.value } }))} />
                <span>{LIBELLES_COULEURS[k]}
                  {/* 4 déc. 2026 : code couleur à coller (ex. #E7B9B1), le sélecteur de l'iPhone n'a pas de case pour ça */}
                  <CodeCouleur valeur={page.couleurs[k]} onChange={(v) => setPage((p) => ({ ...p, couleurs: { ...p.couleurs, [k]: v } }))} />
                </span>
              </div>
            ))}
          </div>
          {/* 4 déc. 2026 : couleurs réglables une par une (vide = automatique, d'après les couleurs ci-dessus) */}
          <h4>Couleurs détaillées</h4>
          <p className="tb-note">Laisse « auto » pour suivre les couleurs ci-dessus, ou choisis une couleur précise. L'aperçu change tout de suite.</p>
          <div className="pg-couleurs">
            {Object.keys(COULEURS_PERSO).map((k) => {
              const auto = { nom: page.couleurs.texte, titres: page.couleurs.texte, prestations: page.couleurs.texte, boutonTexte: page.couleurs.fond }[k];
              return (
                <div key={k} className="pg-couleur">
                  <input type="color" value={page.couleurs[k] || auto} aria-label={COULEURS_PERSO[k]} onChange={(e) => setPage((p) => ({ ...p, couleurs: { ...p.couleurs, [k]: e.target.value } }))} />
                  <span>{COULEURS_PERSO[k]}{page.couleurs[k] ? "" : " (auto)"}
                    <CodeCouleur valeur={page.couleurs[k] || ""} onChange={(v) => setPage((p) => ({ ...p, couleurs: { ...p.couleurs, [k]: v } }))} />
                    {page.couleurs[k] && <button type="button" className="bouton-secondaire" style={{ padding: "2px 8px", fontSize: 13 }} onClick={() => setPage((p) => ({ ...p, couleurs: { ...p.couleurs, [k]: "" } }))}>↺ auto</button>}
                  </span>
                </div>
              );
            })}
          </div>
          <h4>Polices</h4>
          <Champ label="Titres"><select value={page.policeTitre} onChange={(e) => maj("policeTitre")(e.target.value)}>{POLICES.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ>
          <Champ label="Textes"><select value={page.policeTexte} onChange={(e) => maj("policeTexte")(e.target.value)}>{POLICES.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ>
          <h4>Disposition</h4>
          {[["entete", "En-tête"], ["menu", "Menu"], ["titres", "Titres des sections"], ["produits", "Produits"], ["galerie", "Galerie"], ["largeur", "Largeur"], ["fond", "Fond des sections"], ["boutons", "Boutons"], ["flottant", "Bouton WhatsApp flottant"]].map(([k, l]) => (
            <Champ key={k} label={l}><select value={page.disposition[k]} onChange={(e) => setPage((p) => ({ ...p, disposition: { ...p.disposition, [k]: e.target.value } }))}>{DISPOSITIONS[k].map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></Champ>
          ))}
          <button type="button" className="bouton-secondaire" onClick={() => { if (window.confirm(`Revenir aux réglages d'origine du modèle « ${modele(page.modele).nom} » ?`)) setPage((p) => changerModele(p, p.modele)); }}>Revenir au style d'origine du modèle</button>
          <MesModeles page={page} setPage={setPage} />
        </div>
      )}

      {onglet === "sections" && (
        <div className="pp-bloc">
          <p className="tb-note">Active, désactive, renomme et range les sections. Une section vide (ex. « Livraison » pour une prestataire) n'apparaît jamais sur la page. Les sections grisées ne sont pas comprises dans la formule {libelleFormule(formule)} : elles apparaissent toutes seules si tu changes son forfait (onglet « Forfait et tarif »).</p>
          {sectionsDePage(page.sections, formule, modules).map((s, i, l) => (
            <div key={s.id} className={`pg-section ${s.permise ? "" : "grise"}`}>
              <label className="pg-case"><input type="checkbox" disabled={!s.permise} checked={s.actif} onChange={(e) => setPage((p) => ({ ...p, sections: sectionsDePage(p.sections, formule, modules).map(({ id, actif }) => ({ id, actif: id === s.id ? e.target.checked : actif })) }))} /> {SECTIONS.find((x) => x.id === s.id).nom}{!s.permise && " (pas dans sa formule)"}</label>
              {/* 4 déc. 2026 : titre affiché sur la page (ex. « Prestations », « Mes réalisations ») ; vide = titre adapté au métier */}
              {s.permise && <input className="pg-intitule" value={(page.intitules || {})[s.id] || ""} maxLength={40} placeholder={`Titre affiché : ${intituleSection(s.id, { ...page, intitules: {} })}`} aria-label={`Titre affiché pour ${nomSection(s.id)}`} onChange={(e) => setPage((p) => ({ ...p, intitules: { ...(p.intitules || {}), [s.id]: e.target.value } }))} />}
              <div>
                <button type="button" className="bouton-secondaire" disabled={i === 0} onClick={() => setPage((p) => { const x = sectionsDePage(p.sections, formule, modules).map(({ id, actif }) => ({ id, actif })); [x[i - 1], x[i]] = [x[i], x[i - 1]]; return { ...p, sections: x }; })}>↑</button>
                <button type="button" className="bouton-secondaire" disabled={i === l.length - 1} onClick={() => setPage((p) => { const x = sectionsDePage(p.sections, formule, modules).map(({ id, actif }) => ({ id, actif })); [x[i + 1], x[i]] = [x[i], x[i + 1]]; return { ...p, sections: x }; })}>↓</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {onglet === "forfait" && (resto ? <OffreResto page={page} setPage={setPage} /> : <Forfait page={page} setPage={setPage} dossier={dossier} grille={grille} majDossier={majDossier} />)}
      {onglet === "publier" && <Publier page={page} setPage={setPage} pages={pages} dossier={dossier} versions={versions} majDossier={majDossier} enregistrerMaintenant={enregistrerMaintenant} menage={menage} setInfo={setInfo} base={base} />}
      {voir && <Apercu page={page} dossier={dossier} onFermer={() => setVoir(false)} />}
    </div>
  );
}

function AutresLiens({ liens, onChange }) {
  return (
    <div className="pg-champ">
      <span style={{ fontWeight: 600 }}>Autres liens</span>
      {liens.map((x, i) => (
        <div key={i} className="pg-ligne">
          <input style={{ flex: 1 }} value={x.titre} maxLength={40} placeholder="Titre" onChange={(e) => onChange(liens.map((y, j) => (j === i ? { ...y, titre: e.target.value } : y)))} />
          <input style={{ flex: 2 }} value={x.url} maxLength={300} placeholder="https://…" onChange={(e) => onChange(liens.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))} />
          <button type="button" className="bouton-secondaire" onClick={() => onChange(liens.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      {liens.length < 6 && <button type="button" className="bouton-secondaire" onClick={() => onChange([...liens, { titre: "", url: "https://" }])}>+ Ajouter un lien</button>}
      <small className="tb-note">Un lien sans « https:// » valide n'est pas affiché.</small>
    </div>
  );
}
function Avis({ avis, onChange }) {
  return (
    <div className="pg-champ">
      <span style={{ fontWeight: 600 }}>Avis clients</span>
      <small className="tb-note">Uniquement de vrais avis de clients du professionnel (recopiés de ses messages ou de Google), jamais inventés.</small>
      {avis.map((a, i) => (
        <div key={i} className="pg-item-int" style={{ borderTop: "1px solid #3a3034", paddingTop: 8 }}>
          <div className="pg-ligne"><input style={{ flex: 1 }} value={a.nom} maxLength={40} placeholder="Prénom" onChange={(e) => onChange(avis.map((y, j) => (j === i ? { ...y, nom: e.target.value } : y)))} />
            <select value={a.note} onChange={(e) => onChange(avis.map((y, j) => (j === i ? { ...y, note: Number(e.target.value) } : y)))}><option value={0}>Sans note</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select>
            <button type="button" className="bouton-secondaire" onClick={() => onChange(avis.filter((_, j) => j !== i))}>✕</button></div>
          <textarea rows={2} value={a.texte} maxLength={400} placeholder="Texte de l'avis" onChange={(e) => onChange(avis.map((y, j) => (j === i ? { ...y, texte: e.target.value } : y)))} />
        </div>
      ))}
      {avis.length < 12 && <button type="button" className="bouton-secondaire" onClick={() => onChange([...avis, { nom: "", texte: "", note: 5 }])}>+ Ajouter un avis</button>}
    </div>
  );
}

// Code couleur à taper ou coller (#E7B9B1, E7B9B1 ou #EBB) : appliqué dès qu'il est complet
function CodeCouleur({ valeur, onChange }) {
  const [t, setT] = useState(String(valeur || "").toUpperCase());
  useEffect(() => { setT(String(valeur || "").toUpperCase()); }, [valeur]);
  const lire = (x) => {
    let v = String(x || "").trim().replace(/^#?/, "#").toUpperCase();
    if (/^#[0-9A-F]{3}$/.test(v)) v = "#" + v.slice(1).split("").map((c) => c + c).join("");
    return /^#[0-9A-F]{6}$/.test(v) ? v.toLowerCase() : "";
  };
  return (
    <input className="pg-code-couleur" value={t} maxLength={8} inputMode="text" autoCapitalize="characters" spellCheck={false} placeholder="#E7B9B1"
      onChange={(e) => { setT(e.target.value); const v = lire(e.target.value); if (v) onChange(v); }}
      onBlur={() => setT(String(valeur || "").toUpperCase())} />
  );
}

// 4 déc. 2026, 14 h 29 : annuaire → vitrine sans ressaisie. Seuls les champs VIDES de la vitrine sont remplis ;
// rien n'est écrasé, aucune donnée privée (osek, justificatifs, notes) n'est reprise. Textes des boutons selon le métier.
function SyncFiche({ page, setPage, dossier }) {
  const [info, setInfo] = useState("");
  const manque = completerPageDepuisFiche(page, dossier).faits;
  const textes = adapterTextesMetier(page).faits;
  if (!manque.length && !textes.length && !info) return null;
  return (
    <div className="pp-bloc">
      {manque.length > 0 && <>
        <p className="tb-note" style={{ marginTop: 0 }}>Sa fiche de l'annuaire contient déjà : {manque.join(", ")}. Ces cases sont vides ici.</p>
        <button type="button" className="bouton-secondaire" onClick={() => { const r = completerPageDepuisFiche(page, dossier); setPage(() => ajouterJournalPage(r.page, `Repris de la fiche : ${r.faits.join(", ")}`)); setInfo(`✓ Repris : ${r.faits.join(", ")}. Rien d'autre n'a changé.`); }}>⇄ Reprendre ces infos de sa fiche (sans rien écraser)</button>
      </>}
      {textes.length > 0 && <>
        <p className="tb-note">Les boutons parlent encore de « commander » ou de « catalogue ». Pour une prestataire : « {adapterTextesMetier(page).page.boutonWhatsApp} » et « {adapterTextesMetier(page).page.boutonInstagram} ».</p>
        <button type="button" className="bouton-secondaire" onClick={() => { setPage((p) => adapterTextesMetier(p).page); setInfo("✓ Textes des boutons adaptés à son métier (modifiables plus bas)."); }}>✨ Adapter les textes à son métier</button>
      </>}
      {info && <p className="tb-note" role="status">{info}</p>}
    </div>
  );
}

// 4 déc. 2026, 14 h 29 : parcours du client, de la proposition au suivi de l'abonnement. Les étapes vérifiables sont
// cochées toutes seules ; les autres se cochent d'un appui (la date du jour est gardée).
function Parcours({ page, setPage, dossier }) {
  const [signe, setSigne] = useState(false);
  useEffect(() => (dossier && dossier.id ? ecouter(requeteFs(collection(db, "contratsProsSignes"), ouFs("proId", "==", dossier.id)), (s) => setSigne(s.docs.some((x) => x.data().statut === "signe")), () => {}) : undefined), [dossier && dossier.id]);
  const ab = (dossier && dossier.abonnement) || {};
  const auto = {
    tarif: (page.contrats || []).length > 0,
    contrat: signe,
    reglement: (ab.paiements || []).length > 0,
    creation: !page.demo && page.statut !== "suspendue" && page.statut !== "archivee",
    apercu: !!(page.apercu && page.apercu.jeton),
    publiee: page.statut === "publiee",
    abonnement: !!lirePlan(ab.plan) || (ab.actif && Number(ab.mensuel) > 0),
  };
  const fait = (v) => auto[v] || !!(page.parcours || {})[v];
  const basculer = (v) => setPage((p) => {
    const pc = { ...(p.parcours || {}) };
    if (pc[v]) delete pc[v]; else pc[v] = aujourdhuiIsrael();
    return { ...p, parcours: pc };
  });
  const prochaine = ETAPES_PARCOURS.find((e) => !fait(e.v));
  return (
    <div className="pp-bloc">
      <h4 style={{ marginTop: 0 }}>Parcours du client</h4>
      <ol className="pg-parcours">
        {ETAPES_PARCOURS.map((e) => {
          const ok = fait(e.v);
          const manuel = ETAPES_MANUELLES.includes(e.v) && !auto[e.v];
          return (
            <li key={e.v} className={ok ? "fait" : prochaine && prochaine.v === e.v ? "prochaine" : ""}>
              {manuel ? <label className="pg-case" style={{ margin: 0 }}><input type="checkbox" checked={ok} onChange={() => basculer(e.v)} /> {e.l}{(page.parcours || {})[e.v] ? ` · ${(page.parcours || {})[e.v].split("-").reverse().join("/")}` : ""}</label>
                : <span>{ok ? "✅" : "⚪"} {e.l}</span>}
            </li>
          );
        })}
      </ol>
      {prochaine && <p className="tb-note">Prochaine étape : <b>{prochaine.l}</b>.</p>}
      <p className="tb-note">Sa fiche de l'annuaire reste visible ou non indépendamment de sa vitrine.</p>
    </div>
  );
}

/* ---------- Forfait, options et tarif du client ---------- */
function Forfait({ page, setPage, dossier, grille, majDossier }) {
  if (!dossier) return <div className="pp-bloc"><p className="erreur">Le dossier de ce professionnel est introuvable.</p></div>;
  const ab = etatAbonnement(dossier.abonnement, aujourdhuiIsrael());
  // 4 déc. 2026, 14 h 29 : une vraie cliente (fiche acceptée, formule payante) ne doit pas rester en « démonstration »
  const vraieCliente = dossier.statut === "accepte" && !dossier.demo && dossier.formule && dossier.formule !== "referencement";
  return (
    <>
      {page.demo && vraieCliente && (
        <div className="pp-bloc" style={{ border: "1px solid #e7a9b4" }}>
          <p style={{ margin: 0 }}>⚠️ Cette page est marquée « démonstration », alors que {dossier.nomCommercial} est une cliente acceptée en {libelleFormule(dossier.formule)}. En démonstration, son tarif n'ouvre ni échéancier ni abonnement.</p>
          <button type="button" className="pp-bouton" onClick={() => setPage((p) => ajouterJournalPage({ ...p, demo: false }, "N'est plus une démonstration (vraie cliente)"))}>✓ C'est une vraie cliente : enlever « démonstration »</button>
          <p className="tb-note">Sa vitrine reste en création, non publiée : rien n'est mis en ligne tant que tu ne touches pas « Publier ».</p>
        </div>
      )}
      <Parcours page={page} setPage={setPage} dossier={dossier} />
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Forfait et options</h4>
        <p className="tb-note">Changer la formule ou une option met tout à jour : sections de la page et, pour Business, son espace. Aucune donnée n'est perdue.</p>
        <Champ label="Formule"><select value={dossier.formule} onChange={(e) => majDossier({ formule: e.target.value }, `Formule : ${libelleFormule(e.target.value)}`)}>{FORMULES_PRO.map((f) => <option key={f.v} value={f.v}>{f.l}</option>)}</select></Champ>
        {dossier.formule === "business" && (
          <div className="pg-champ">
            <span style={{ fontWeight: 600 }}>Options Business</span>
            {MODULES_BUSINESS.map(([id, nom]) => (
              <label key={id} className="pg-case"><input type="checkbox" checked={dossier.modules.includes(id)} onChange={(e) => majDossier({ modules: e.target.checked ? [...dossier.modules, id] : dossier.modules.filter((m) => m !== id) }, `Option ${nom} ${e.target.checked ? "ajoutée" : "retirée"}`)} /> {nom}</label>
            ))}
            <small className="tb-note">L'agenda en ligne existe déjà dans l'espace pro. Les autres modules de l'espace Business arrivent au lot 5 : ce que tu coches maintenant sera ouvert automatiquement.</small>
          </div>
        )}
      </div>
      <TarifClient page={page} setPage={setPage} grille={grille} formule={dossier.formule} modules={dossier.modules}
        contact={{ prenom: dossier.prenom, telephone: dossier.whatsapp || dossier.telephone, proId: dossier.id }}
        client={{ proId: dossier.id, nomCommercial: dossier.nomCommercial, nom: [dossier.prenom, dossier.nom].filter(Boolean).join(" "), prenom: dossier.prenom, telephone: dossier.whatsapp || dossier.telephone, email: dossier.email, osek: dossier.osek }}
        suivi={ab.actif ? `Abonnement suivi : ${shekels(dossier.abonnement.mensuel)}/mois · ${ab.payes} mois payés · ${ab.retard > 0 ? `${ab.retard} mois en retard` : "à jour"}${ab.prochaine ? ` · prochaine échéance ${ab.prochaine.split("-").reverse().join("/")}` : ""}` : ""}
        sansPlan={!lirePlan((dossier.abonnement || {}).plan)}
        appliquerAbonnement={(k) => majDossier({ abonnement: abonnementDepuisContrat(k, dossier.abonnement) }, `Abonnement : ${shekels(k.totalMensuel)}/mois à partir du ${k.premierMoisPaye || k.debut || "?"}`)} />
      {/* 4 déc. 2026, 14 h 36 (Rebecca) : le paiement du jour se note ici, juste après l'accord sur le tarif */}
      {!page.demo && lirePlan((dossier.abonnement || {}).plan) && (
        <div className="pp-bloc">
          <h4 style={{ marginTop: 0 }}>Paiements de {dossier.nomCommercial}</h4>
          <PlanPaiement d={dossier} ab={lireAbonnement(dossier.abonnement)} sauver={(suite, msg) => majDossier({ abonnement: suite.abonnement }, msg)} />
        </div>
      )}
    </>
  );
}

// Tarif du client et historique des tarifs acceptés (commun aux pros et aux restaurants)
function TarifClient({ page, setPage, grille, formule, modules, suivi = "", appliquerAbonnement = null, nomFormule = "", contact = null, client = null, sansPlan = false }) {
  const [info, setInfo] = useState("");
  // 4 déc. 2026 : liens de paiement (Réglages › Paiements) pour le message qui accompagne le contrat
  const [liensPaiement, setLiensPaiement] = useState({});
  useEffect(() => ecouter(docRef(db, "reglages", "paiement"), (x) => setLiensPaiement(x.exists() ? x.data() : {}), () => {}), []);
  const [appliquer, setAppliquer] = useState(true);
  const t = page.tarif;
  const c = calculTarif(t, grille, formule, modules);
  if (nomFormule) c.lignes[0].nom = nomFormule;
  const majT = (patch) => setPage((p) => ({ ...p, tarif: { ...p.tarif, ...patch } }));
  const majOpt = (id, patch) => majT({ options: { ...t.options, [id]: { ...(t.options[id] || {}), ...patch } } });
  const nombre = (v) => (v === "" ? null : Number(v));
  const contrat = contratEnVigueur(page);
  const accepter = async () => {
    const k = contratDepuisTarif(t, grille, formule, modules);
    if (nomFormule) k.lignes[0].nom = nomFormule;
    setPage((p) => ajouterJournalPage({ ...p, contrats: [k, ...(p.contrats || [])].slice(0, 40) }, `Tarif accepté : ${shekels(k.totalCreation)} + ${shekels(k.totalMensuel)}/mois`));
    if (appliquerAbonnement && appliquer && !page.demo) {
      await appliquerAbonnement(k);
      setInfo("Tarif enregistré dans l'historique et abonnement mis à jour dans son dossier.");
    } else setInfo(page.demo ? "Tarif gardé dans l'historique. Page de démonstration : aucun abonnement démarré." : "Tarif enregistré dans l'historique.");
  };
  return (
    <>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Tarif de ce client</h4>
        {page.demo && <p className="tb-note">🎭 Page de démonstration : rien n'est facturé, aucun abonnement n'est démarré.</p>}
        <p className="tb-note">Prix de départ = ta grille. Change ce que tu veux pour ce client : ta grille n'est pas modifiée, et un tarif accepté ne change plus jamais, même si tu modifies ta grille.</p>
        {/* 4 déc. 2026 : options ponctuelles (logo…) ; prix modifiable, remise ou offerte comme les autres lignes */}
        <div className="pg-case" style={{ display: "block" }}>
          <b>Options ponctuelles</b>
          {(Array.isArray(grille && grille.extras) && grille.extras.length ? grille.extras : EXTRAS_DEFAUT).map((x) => (
            <label key={x.id} className="pg-case"><input type="checkbox" checked={t.extras.includes(x.id)} onChange={(e) => majT({ extras: e.target.checked ? [...t.extras, x.id] : t.extras.filter((y) => y !== x.id) })} /> {x.nom} ({x.creation} ₪, une fois)</label>
          ))}
        </div>
        <table className="pg-table"><thead><tr><th></th><th>Création</th><th>Par mois</th></tr></thead><tbody>
          {c.lignes.map((l, i) => (
            <tr key={l.nom}>
              <td>{l.nom}{l.offerte ? " 🎁" : ""}</td>
              <td><input type="number" min="0" inputMode="decimal" value={i === 0 ? t.creation ?? "" : (t.options[l.id] || {}).creation ?? ""} placeholder={String(l.grilleCreation)} disabled={l.offerte} onChange={(e) => (i === 0 ? majT({ creation: nombre(e.target.value) }) : majOpt(l.id, { creation: nombre(e.target.value) }))} /></td>
              <td>{l.ponctuelle ? <small>une fois</small> : <input type="number" min="0" inputMode="decimal" value={i === 0 ? t.mensuel ?? "" : (t.options[l.id] || {}).mensuel ?? ""} placeholder={String(l.grilleMensuel)} disabled={l.offerte} onChange={(e) => (i === 0 ? majT({ mensuel: nombre(e.target.value) }) : majOpt(l.id, { mensuel: nombre(e.target.value) }))} />}</td>
            </tr>
          ))}
        </tbody></table>
        {c.lignes.slice(1).map((l) => <label key={l.id} className="pg-case"><input type="checkbox" checked={l.offerte} onChange={(e) => majOpt(l.id, { offerte: e.target.checked })} /> Option « {l.nom} » offerte</label>)}
        <div className="pg-grille2">
          <Champ label="Remise en %"><input type="number" min="0" max="100" inputMode="decimal" value={t.remisePct || ""} onChange={(e) => majT({ remisePct: Number(e.target.value) })} /></Champ>
          <Champ label="Remise en ₪ sur la création"><input type="number" min="0" inputMode="decimal" value={t.remiseCreationShekels || ""} onChange={(e) => majT({ remiseCreationShekels: Number(e.target.value) })} /></Champ>
          <Champ label="Remise en ₪ par mois"><input type="number" min="0" inputMode="decimal" value={t.remiseMoisShekels || ""} onChange={(e) => majT({ remiseMoisShekels: Number(e.target.value) })} /></Champ>
          <Champ label="Mois d'abonnement offerts"><input type="number" min="0" max="36" inputMode="numeric" value={t.moisOfferts || ""} onChange={(e) => majT({ moisOfferts: Number(e.target.value) })} /></Champ>
          <Champ label="Début de l'abonnement"><input type="date" value={t.debutAbonnement} onChange={(e) => majT({ debutAbonnement: e.target.value })} /></Champ>
          <Champ label="Création payée en (fois)"><select value={t.versements || 1} onChange={(e) => majT({ versements: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n === 1 ? "1 fois" : `${n} fois`}</option>)}</select></Champ>
          <Champ label="Premier versement le"><input type="date" value={t.premierVersement || ""} onChange={(e) => majT({ premierVersement: e.target.value })} /></Champ>
        </div>
        {(t.versements || 1) > 1 && c.totalCreation > 0 && <p className="tb-note">Échéancier : {echeancierCreation(c.totalCreation, t.versements, t.premierVersement).map((e) => `${shekels(e.montant)}${e.date ? ` le ${e.date.split("-").reverse().join("/")}` : ""}`).join(" · ")}</p>}
        <label className="pg-case"><input type="checkbox" checked={t.creationOfferte} onChange={(e) => majT({ creationOfferte: e.target.checked })} /> Création offerte</label>
        <label className="pg-case"><input type="checkbox" checked={!!t.sansEngagement} onChange={(e) => majT({ sansEngagement: e.target.checked })} /> Abonnement sans engagement (arrêt à tout moment)</label>
        <label className="pg-case"><input type="checkbox" checked={t.preferentiel} onChange={(e) => majT({ preferentiel: e.target.checked })} /> Tarif préférentiel permanent</label>
        <Texte label="Note sur ce tarif (privée)" long valeur={t.note} max={300} onChange={(v) => majT({ note: v })} />
        <div className="pg-total">
          <p>Création : <b>{shekels(c.totalCreation)}</b>{c.remiseCreation > 0 && <small> (grille {shekels(c.grilleCreation)})</small>}</p>
          <p>Abonnement : <b>{shekels(c.totalMensuel)} / mois</b>{c.remiseMensuel > 0 && <small> (grille {shekels(c.grilleMensuel)})</small>}</p>
          {/* 4 déc. 2026, 14 h 36 : mensualités réelles = part de la création + abonnement, et ce qui est dû aujourd'hui */}
          {(() => {
            const ech = echeancierCreation(c.creationOfferte ? 0 : c.totalCreation, t.versements || 1, t.premierVersement || t.debutAbonnement || "");
            if (!ech.length) return null;
            const memeDebut = (t.premierVersement || t.debutAbonnement || "").slice(0, 7) === (c.premierMoisPaye || t.debutAbonnement || "").slice(0, 7);
            if (ech.length === 1) return <p>À payer au départ : <b>{shekels(ech[0].montant + (memeDebut ? c.totalMensuel : 0))}</b>{memeDebut && c.totalMensuel ? ` (création ${shekels(ech[0].montant)} + 1er mois ${shekels(c.totalMensuel)})` : ""}</p>;
            return <>
              <p>Mensualités : <b>{ech.length} × {shekels(ech[0].montant + c.totalMensuel)}</b> (création {shekels(ech[0].montant)} + abonnement {shekels(c.totalMensuel)}), puis <b>{shekels(c.totalMensuel)} / mois</b></p>
              <p>À payer {ech[0].date === aujourdhuiIsrael() ? "aujourd'hui" : ech[0].date ? `le ${ech[0].date.split("-").reverse().join("/")}` : "au départ"} : <b>{shekels(ech[0].montant + (memeDebut ? c.totalMensuel : 0))}</b></p>
            </>;
          })()}
          {c.moisOfferts > 0 && <p>🎁 {c.moisOfferts} mois offerts{c.premierMoisPaye ? ` : premier mois payé le ${c.premierMoisPaye.split("-").reverse().join("/")}` : ""}</p>}
        </div>
        <Proposition page={page} c={c} formule={nomFormule || libelleFormule(formule)} formuleId={formule} modules={modules} contact={contact} />
        {appliquerAbonnement && !page.demo && <label className="pg-case"><input type="checkbox" checked={appliquer} onChange={(e) => setAppliquer(e.target.checked)} /> Mettre à jour le suivi d'abonnement de son dossier</label>}
        <button type="button" className="pp-bouton" onClick={accepter}>✓ Le client accepte ce tarif</button>
        {info && <p className="tb-note">{info}</p>}
      </div>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Historique des tarifs acceptés</h4>
        {suivi && <p className="tb-note">{suivi}</p>}
        {/* 4 déc. 2026, 14 h 29 : tarif accepté quand la page était en « démonstration » → l'échéancier se crée ici, sans tout refaire */}
        {contrat && appliquerAbonnement && !page.demo && sansPlan && (
          <div className="tb-actions"><button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={async () => { await appliquerAbonnement(contrat); setInfo("✓ Échéancier et abonnement créés dans son dossier à partir du tarif en vigueur."); }}>📅 Créer l'échéancier depuis le tarif en vigueur</button></div>
        )}
        {!(page.contrats || []).length && <p className="tb-note">Aucun tarif accepté pour l'instant.</p>}
        {(page.contrats || []).map((k, i) => (
          <div key={k.leMs} className="pg-contrat">
            <b>{i === 0 ? "En vigueur · " : ""}{fmt(k.leMs)}</b>{k.formule !== "vitrine" || !nomFormule ? ` · ${nomFormule || libelleFormule(k.formule)}` : ` · ${nomFormule}`}{(k.modules || []).length ? ` + ${k.modules.length} option(s)` : ""}
            <br />Création {shekels(k.totalCreation)}{k.creationOfferte ? " (offerte)" : ""}{(k.echeancier || []).length > 1 ? ` en ${k.echeancier.length} fois` : ""} · {shekels(k.totalMensuel)}/mois{k.moisOfferts ? ` · ${k.moisOfferts} mois offerts` : ""}{k.preferentiel ? " · tarif préférentiel" : ""}{k.note ? ` · ${k.note}` : ""}
            {i === 0 && client && <ContratBoutons k={k} client={client} grille={grille} formule={nomFormule || libelleFormule(k.formule)} liensPaiement={liensPaiement} />}
          </div>
        ))}
        {contrat && appliquerAbonnement && <p className="tb-note">Les encaissements se notent ici ou dans le dossier du pro (Annuaire des professionnels) ; ils comptent tout seuls dans le tableau de bord (Digital) et apparaissent dans le Calendrier.</p>}
      </div>
    </>
  );
}

// 4 déc. 2026 (Rebecca : « elle a dit OK, comment j'ai le contrat pour lui envoyer ? ») : le contrat part du tarif
// accepté (figé). Un appui : le PDF ; un autre : le message WhatsApp avec le premier versement et les liens de paiement.
function ContratBoutons({ k, client, grille, formule, liensPaiement }) {
  const [info, setInfo] = useState("");
  const date = aujourdhuiIsrael();
  const nomFichier = `Contrat-${numeroContrat(k, client.nomCommercial)}.pdf`;
  const pdf = async () => {
    const r = await partagerPdf(contratProPdf({ k, client, grille, formule, date }), nomFichier, "Contrat Rebecca Services");
    setInfo(r === "annule" ? "" : "📄 Contrat prêt : envoie-le sur WhatsApp, puis le message ci-dessous.");
  };
  const message = messageContrat({ k, client, formule, liensPaiement });
  // 4 déc. 2026, 13 h 53 : contrat à signer en ligne (#/signer/CODE), montants et dates déjà remplis
  const [code, setCode] = useState("");
  // 4 déc. 2026, 15 h 36 (Rebecca) : un contrat déjà préparé (même après fermeture de l'appli) garde son bouton d'envoi
  const [signe, setSigne] = useState(null);
  useEffect(() => (client.proId ? ecouter(requeteFs(collection(db, "contratsProsSignes"), ouFs("proId", "==", client.proId)), (s) => {
    const l = s.docs.map((x) => ({ code: x.id, ...x.data() })).filter((x) => Number(x.contratLeMs) === Number(k.leMs));
    // un contrat préparé avec un ancien texte (clause modifiée depuis) n'est pas proposé : il faut le préparer à nouveau
    const texteActuel = contratASigner({ k, client, grille, formule, proId: client.proId, date }).sections;
    const attente = l.find((x) => x.statut === "a_signer" && x.sections === texteActuel);
    const fait = l.find((x) => x.statut === "signe");
    if (attente) setCode(attente.code);
    setSigne(fait || null);
  }, () => {}) : undefined), [client.proId, k.leMs]);
  const aSigner = async () => {
    if (!client.proId) return setInfo("Dossier du pro introuvable.");
    const c = codeSignature();
    try {
      // un seul contrat en attente par pro : l'ancien (montants ou texte d'avant) est retiré, jamais un contrat signé
      const anciens = await lireDocs(requeteFs(collection(db, "contratsProsSignes"), ouFs("proId", "==", client.proId))).catch(() => null);
      if (anciens) await Promise.all(anciens.docs.filter((x) => x.data().statut === "a_signer").map((x) => majDoc(x.ref, { statut: "annule" }).catch(() => {})));
      await ecrireDoc(docRef(db, "contratsProsSignes", c), { ...contratASigner({ k, client, grille, formule, proId: client.proId, date }), creeLe: horodatage() });
      setCode(c);
      setInfo("✍️ Contrat prêt à signer : envoie-lui le lien.");
    } catch (x) { setInfo("Création impossible : as-tu publié les règles Firebase v47 ?"); }
  };
  const msgSig = code ? messageSignature({ client, code }) : "";
  const [lire, setLire] = useState(false);
  return (
    <>
    {/* 4 déc. 2026, 14 h 30 (Rebecca) : lire le contrat avant de l'envoyer */}
    <div className="tb-actions" style={{ marginTop: 6 }}>
      <button type="button" className="bouton-secondaire" onClick={() => setLire(!lire)}>{lire ? "Fermer le contrat" : "👁 Lire le contrat avant de l'envoyer"}</button>
    </div>
    {lire && (
      <div className="pg-lecture-contrat">
        <p className="tb-note">Contrat n° {numeroContrat(k, client.nomCommercial)} · formule {formule}</p>
        {texteContrat({ k, client, grille, formule }).map((s, i) => (
          <div key={i}><b>{s.titre}</b>{s.lignes.map((l, j) => <p key={j} style={{ margin: "2px 0" }}>{l}</p>)}</div>
        ))}
      </div>
    )}
    <div className="tb-actions" style={{ marginTop: 6 }}>
      {signe && <p className="tb-note" style={{ width: "100%" }}>✅ Contrat signé par {signe.signataire || "le client"}. Le PDF signé est dans sa fiche (Annuaire › « ✍️ Contrats »).</p>}
      {!code && !signe && <button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={aSigner}>✍️ Préparer le contrat à signer</button>}
      {code && !signe && <p className="tb-note" style={{ width: "100%" }}>✍️ Contrat prêt : envoie-lui le lien ci-dessous pour qu'elle le signe.</p>}
      {code && !signe && <a className="bouton-secondaire" href={lienSignature(code)} target="_blank" rel="noopener noreferrer">👁 Voir sa page de signature</a>}
      {code && !signe && <button type="button" className="bouton-secondaire" onClick={() => { try { navigator.clipboard.writeText(lienSignature(code)); setInfo("Lien copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier le lien</button>}
      {code && !signe && (client.telephone ? <a className="pp-bouton" style={{ marginTop: 0 }} href={lienWhatsApp(client.telephone, msgSig)} target="_blank" rel="noopener noreferrer">💬 Envoyer le contrat à signer</a>
        : <button type="button" className="bouton-secondaire" onClick={() => { try { navigator.clipboard.writeText(msgSig); setInfo("Message copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier le lien de signature</button>)}
      <button type="button" className="bouton-secondaire" onClick={pdf}>📄 Contrat en PDF</button>
      {client.telephone ? <a className="bouton-secondaire" href={lienWhatsApp(client.telephone, message)} target="_blank" rel="noopener noreferrer">💬 Message + premier versement</a>
        : <button type="button" className="bouton-secondaire" onClick={() => { try { navigator.clipboard.writeText(message); setInfo("Message copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier le message</button>}
      {info && <small className="tb-note">{info}</small>}
    </div>
    </>
  );
}

// 3 déc. 2026 - Simulateur commercial : coût sur la durée, proposition PDF, message WhatsApp prêt, proposition enregistrée.
// Les prix viennent du calcul ci-dessus (grille + ce que Rebecca a changé pour ce client) : rien n'est inventé ici.
function Proposition({ page, c, formule, formuleId, modules, contact }) {
  const [mois, setMois] = useState(12);
  const [info, setInfo] = useState("");
  const d = coutSurDuree(c, mois);
  const nom = page.nom || "";
  const prenom = (contact && contact.prenom) || "";
  const tel = contact && contact.telephone;
  const auj = aujourdhuiIsrael();
  const message = messageProposition({ prenom, nomCommerce: nom, formule, c, mois });
  const pdf = async () => {
    const octets = propositionPdf({ nomCommerce: nom, prenom, formule, c, mois, date: auj });
    const r = await partagerPdf(octets, `Proposition-${(nom || "client").replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`, "Proposition Rebecca Services");
    setInfo(r === "annule" ? "" : "📄 Proposition prête.");
  };
  const enregistrer = async () => {
    try {
      const prop = propositionDepuisCalcul({ c, formule: formuleId, modules, mois, proId: (contact && contact.proId) || "", pageId: page.id || "", nom });
      await addDoc(collection(db, "propositionsCommerciales"), { json: JSON.stringify(prop), creeLe: horodatage() });
      setInfo("✓ Proposition enregistrée (Rebecca seule y a accès).");
    } catch (x) { setInfo("Enregistrement impossible : vérifie la connexion."); }
  };
  return (
    <div className="pg-champ" style={{ borderTop: "1px solid #3a3034", paddingTop: 8 }}>
      <span style={{ fontWeight: 600 }}>Proposition au client</span>
      <Champ label="Calculer sur"><select value={mois} onChange={(e) => setMois(Number(e.target.value))}>{DUREES_CALCUL.map((n) => <option key={n} value={n}>{n} mois</option>)}</select></Champ>
      <p className="tb-note">Total sur {d.mois} mois : <b>{shekels(d.total)}</b> (soit {shekels(d.moyenneParMois)} par mois en moyenne){d.moisOfferts ? ` · ${d.moisOfferts} mois offerts` : ""}{d.economie > 0 ? ` · économie ${shekels(d.economie)} par rapport à la grille (${shekels(d.grille)})` : ""}</p>
      <div className="tb-actions">
        <button type="button" className="bouton-secondaire" onClick={pdf}>📄 Proposition en PDF</button>
        {tel ? <a className="bouton-secondaire" href={lienWhatsApp(tel, message)} target="_blank" rel="noopener noreferrer">💬 Envoyer sur WhatsApp</a>
          : <button type="button" className="bouton-secondaire" onClick={() => { try { navigator.clipboard.writeText(message); setInfo("Message copié."); } catch (x) { setInfo("Copie impossible."); } }}>📋 Copier le message</button>}
        <button type="button" className="bouton-secondaire" onClick={enregistrer}>💾 Garder cette proposition</button>
      </div>
      {info && <p className="tb-note" role="status">{info}</p>}
    </div>
  );
}

// Restaurants (lot R1) : offre des 10 premiers restaurants qui ont SIGNÉ leur contrat, puis tarif du restaurant
function OffreResto({ page, setPage }) {
  const [contrats, setContrats] = useState(null);
  useEffect(() => { lireContratsSignes().then(setContrats, () => setContrats([])); }, []);
  const o = offreLancement(contrats || [], offreLancementMenu());
  const benef = o.beneficiaires.find((b) => b.id === page.contratId);
  const grille = { vitrine: { creation: fraisCreationMenu(), mois: prixMenuMensuel() } };
  const appliquerOffre = () => setPage((p) => ajouterJournalPage({ ...p, tarif: { ...p.tarif, creationOfferte: true, mensuel: prixMenuLancement(), note: `Offre de lancement (${benef ? `${benef.rang}e restaurant signé` : "restaurant signé"}) : création offerte, ${prixMenuLancement()} ₪/mois pendant ${moisMenuLancement()} mois puis ${prixMenuMensuel()} ₪/mois. Les livraisons restent payantes selon le contrat.` } }, "Offre de lancement appliquée"));
  return (
    <>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Offre des {o.places} premiers restaurants</h4>
        {contrats === null ? <p className="tb-note">Chargement des contrats…</p> : (
          <>
            <p><b>{o.restantes}</b> place{o.restantes > 1 ? "s" : ""} restante{o.restantes > 1 ? "s" : ""} sur {o.places} · {o.signes} contrat{o.signes > 1 ? "s" : ""} signé{o.signes > 1 ? "s" : ""}</p>
            <p className="tb-note">Comptés dans l'ordre de signature du contrat partenaire (pas les simples formulaires). L'offre concerne la page et le menu ; les livraisons restent payantes selon les formules A et B.</p>
            {o.beneficiaires.map((b) => <p key={b.id} className="tb-note" style={{ margin: "2px 0" }}>{b.rang}. {b.nom || "Restaurant"} · signé le {fmt(b.signeLeMs)}</p>)}
            <Champ label="Contrat de ce restaurant">
              <select value={page.contratId || ""} onChange={(e) => setPage((p) => ({ ...p, contratId: e.target.value }))}>
                <option value="">Pas encore signé</option>
                {(contrats || []).map((c) => <option key={c.id} value={c.id}>{c.nom || c.id}</option>)}
              </select>
            </Champ>
            {page.contratId && (benef
              ? <><p>🎁 Ce restaurant bénéficie de l'offre ({benef.rang}e signé).</p><button type="button" className="pp-bouton" onClick={appliquerOffre}>Appliquer l'offre de lancement au tarif</button></>
              : <p className="tb-note">Ce restaurant n'est pas dans les {o.places} premiers : tarif normal ({fraisCreationMenu()} ₪ de création + {prixMenuMensuel()} ₪/mois).</p>)}
          </>
        )}
      </div>
      <TarifClient page={page} setPage={setPage} grille={grille} formule="vitrine" modules={[]} nomFormule="Page et menu en ligne" />
    </>
  );
}

/* ---------- Publication, apercu prive, QR code, versions, sauvegarde ---------- */
function Publier({ page, setPage, pages, dossier, versions, majDossier, enregistrerMaintenant, menage, setInfo, base }) {
  const [qr, setQr] = useState("");
  const [enCours, setEnCours] = useState("");
  const adresseAvant = useRef(page.adresse);
  const lien = lienPage(SITE_OFFICIEL, page.adresse);
  const erreurs = erreursPage(page, pages, dossier);
  const nbErreurs = Object.keys(erreurs).length;
  useEffect(() => { if (enLigne(page)) QRCode.toDataURL(lien, { margin: 1, width: 600 }).then(setQr, () => setQr("")); else setQr(""); }, [lien, page.statut]); // eslint-disable-line react-hooks/exhaustive-deps
  const lienAnnuaire = (actif) => {
    if (page.demo) return Promise.resolve();
    if (page.type === "restaurant") return lienSurFicheResto(page.restoId, actif ? lien : "").catch(() => {});
    if (!dossier) return Promise.resolve();
    const nouveau = actif ? lien : dossier.siteDigital === lien ? "" : dossier.siteDigital;
    return nouveau === dossier.siteDigital ? Promise.resolve() : majDossier({ siteDigital: nouveau }, actif ? `Page en ligne : ${lien}` : "Page retirée de la fiche");
  };
  const publier = async () => {
    if (nbErreurs) return setInfo(Object.values(erreurs).join(" "));
    if (page.demo) return setInfo("Page de démonstration : décoche « démonstration » (plus bas) quand le client a accepté, puis publie.");
    setEnCours("Publication…");
    try {
      await enregistrerMaintenant();
      const ancienne = enLigne(page) || ["suspendue", "archivee"].includes(page.statut) ? adresseAvant.current : "";
      const p = await publierPage(ajouterJournalPage(page, enLigne(page) ? "Nouvelle version publiée" : "Publiée"), dossier, versions, ancienne);
      base.current = p.majLeMs;
      adresseAvant.current = p.adresse;
      setPage(p);
      // 3 déc. 2026 (incident Mode & Tendances 26) : la fiche de l'annuaire reprend les informations de la vitrine
      // dans ses champs VIDES seulement (spécialité, présentation, tarifs, zone, horaires…) : rien n'est écrasé.
      // Un seul enregistrement (lien + champs complétés) pour ne jamais repartir d'une copie périmée de la fiche.
      const r = dossier && page.type !== "restaurant" && !page.demo ? completerSansEcraser(dossier, champsDepuisVitrine(p), Object.keys(champsDepuisVitrine(p)).filter((k) => k !== "siteDigital")) : { faits: [] };
      if (r.faits.length && dossier.siteDigital !== lien) await majDossier({ siteDigital: lien, ...Object.fromEntries(r.faits.map((k) => [k, r.dossier[k]])) }, `Page en ligne : ${lien} · fiche complétée depuis la vitrine : ${r.faits.join(", ")}`, r.faits);
      else if (r.faits.length) await majDossier(Object.fromEntries(r.faits.map((k) => [k, r.dossier[k]])), `Fiche complétée depuis la vitrine : ${r.faits.join(", ")}`, r.faits);
      else await lienAnnuaire(true);
      setTimeout(menage, 2500);
      setInfo("");
    } catch (e) {
      setInfo("Publication impossible : " + (e && e.message ? e.message : "vérifie la connexion."));
    }
    return setEnCours("");
  };
  const retirer = async (statut) => {
    const libelle = statut === "suspendue" ? "Suspendre la page ? Elle affichera « momentanément indisponible ». Rien n'est effacé." : "Archiver la page ? Elle ne sera plus visible. Rien n'est effacé, tu peux la remettre en ligne.";
    if (!window.confirm(libelle)) return;
    setEnCours("…");
    try {
      await enregistrerMaintenant();
      const p = await retirerPage(ajouterJournalPage(page, statut === "suspendue" ? "Suspendue" : "Archivée"), statut);
      base.current = p.majLeMs;
      setPage(p);
      await lienAnnuaire(false);
    } catch { setInfo("Impossible pour l'instant. Vérifie la connexion."); }
    setEnCours("");
  };
  const apercuPrive = async () => {
    setEnCours("Création du lien…");
    try {
      const a = await creerApercu(page, dossier);
      setPage((p) => ajouterJournalPage({ ...p, apercu: a }, "Lien d'aperçu privé créé"));
    } catch { setInfo("Lien d'aperçu impossible. Vérifie la connexion."); }
    setEnCours("");
  };
  const lienPrive = page.apercu.jeton && page.apercu.expireLeMs > Date.now() ? lienApercu(SITE_OFFICIEL, page.apercu.jeton) : "";
  const telWa = dossier ? dossier.whatsapp || dossier.telephone : page.whatsapp;
  const exporter = async () => {
    setEnCours("Préparation de la sauvegarde…");
    try { telecharger(await exporterPages([page], { [page.id]: versions }), `sauvegarde-${page.adresse || page.id}.zip`); } catch { setInfo("Sauvegarde impossible."); }
    setEnCours("");
  };
  return (
    <>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Adresse de la page</h4>
        <Champ label="rebeccaservices.com/p/…" aide="Lettres minuscules, chiffres et tirets.">
          <input value={page.adresse} maxLength={40} onChange={(e) => setPage((p) => ({ ...p, adresse: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))} />
        </Champ>
        <Texte label="Titre pour Google et WhatsApp (facultatif)" valeur={page.seo.titre} max={70} placeholder={[page.nom, page.specialite].filter(Boolean).join(" – ")} onChange={(v) => setPage((p) => ({ ...p, seo: { ...p.seo, titre: v } }))} />
        <Texte label="Description pour Google et WhatsApp (facultatif)" long valeur={page.seo.description} max={170} placeholder={page.accroche || "Reprend la phrase d'accroche"} onChange={(v) => setPage((p) => ({ ...p, seo: { ...p.seo, description: v } }))} />
        <label className="pg-case"><input type="checkbox" checked={page.demo} onChange={(e) => setPage((p) => ajouterJournalPage({ ...p, demo: e.target.checked }, e.target.checked ? "Passée en démonstration" : "N'est plus une démonstration"))} /> Page de démonstration (privée, jamais publiée)</label>
        {nbErreurs > 0 && <ul className="erreur">{Object.values(erreurs).map((e) => <li key={e}>{e}</li>)}</ul>}
        <div className="tb-actions">
          <button type="button" className="pp-bouton" disabled={!!enCours || page.demo} onClick={publier}>{enLigne(page) ? (modifsNonPubliees(page) ? "Publier la nouvelle version" : "Republier") : "Publier la page"}</button>
          {enLigne(page) && <button type="button" className="bouton-secondaire" onClick={() => retirer("suspendue")}>Suspendre</button>}
          {page.statut !== "archivee" && (enLigne(page) || page.statut === "suspendue") && <button type="button" className="bouton-secondaire" onClick={() => retirer("archivee")}>Archiver</button>}
        </div>
        {enCours && <p className="tb-note">⏳ {enCours}</p>}
        {enLigne(page) && <p className="tb-note">En ligne depuis le {fmt(page.publieeLeMs)}. Tes modifications restent dans le brouillon jusqu'à « Publier la nouvelle version ».</p>}
      </div>
      {enLigne(page) && (
        <div className="pp-bloc">
          <h4 style={{ marginTop: 0 }}>Partager</h4>
          <p><a href={lien} target="_blank" rel="noopener noreferrer">{lien}</a></p>
          <div className="tb-actions">
            <button type="button" className="bouton-secondaire" onClick={() => navigator.clipboard && navigator.clipboard.writeText(lien).then(() => setInfo("Lien copié."), () => {})}>Copier le lien</button>
            {telWa && <a className="bouton-secondaire" href={lienWhatsAppPage(telWa, `Bonjour, votre page est en ligne : ${lien}`)} target="_blank" rel="noopener noreferrer">Envoyer au client</a>}
          </div>
          {qr && <><img src={qr} alt="QR code de la page" style={{ width: 180, background: "#fff", padding: 8, borderRadius: 10, marginTop: 12 }} /><br /><a className="bouton-secondaire" href={qr} download={`qr-${page.adresse}.png`}>Télécharger le QR code</a></>}
        </div>
      )}
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Aperçu privé pour le client</h4>
        <p className="tb-note">Un lien secret (valable 14 jours) pour que le client voie sa page avant la publication. Il montre le brouillon au moment où tu crées le lien : recrée-le après des changements.</p>
        <div className="tb-actions">
          <button type="button" className="bouton-secondaire" disabled={!!enCours} onClick={apercuPrive}>{lienPrive ? "Mettre à jour l'aperçu" : "Créer le lien d'aperçu"}</button>
          {lienPrive && telWa && <a className="bouton-secondaire" href={lienWhatsAppPage(telWa, `Bonjour, voici l'aperçu de votre page avant publication : ${lienPrive}`)} target="_blank" rel="noopener noreferrer" onClick={() => setPage((p) => ({ ...p, parcours: { ...(p.parcours || {}), apercu: aujourdhuiIsrael() } }))}>Envoyer sur WhatsApp</a>}
          {lienPrive && <button type="button" className="bouton-secondaire" onClick={async () => { await supprimerApercu(page.apercu.jeton).catch(() => {}); setPage((p) => ({ ...p, apercu: { jeton: "", expireLeMs: 0 } })); }}>Retirer le lien</button>}
        </div>
        {lienPrive && <p className="tb-note" style={{ wordBreak: "break-all" }}>{lienPrive} · expire le {fmt(page.apercu.expireLeMs)}</p>}
      </div>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Anciennes versions ({versions.length} / 5)</h4>
        <p className="tb-note">Les 5 dernières versions publiées. Restaurer remet la version dans le brouillon (rien ne change en ligne avant « Publier »). Les versions ne recopient pas les photos : elles les réutilisent.</p>
        {versions.map((v) => (
          <div key={v.leMs} className="pg-ligne" style={{ justifyContent: "space-between" }}>
            <span>{fmt(v.leMs)} · {libelleModele(v.page.modele)}</span>
            <button type="button" className="bouton-secondaire" onClick={() => { if (window.confirm("Remettre cette version dans le brouillon ?")) setPage((p) => ajouterJournalPage(restaurerVersion(p, v), `Version du ${fmt(v.leMs)} restaurée`)); }}>Restaurer</button>
          </div>
        ))}
      </div>
      <div className="pp-bloc">
        <h4 style={{ marginTop: 0 }}>Sauvegarde</h4>
        <p className="tb-note">Télécharge un fichier ZIP (textes, versions et photos) dans ton iPhone ou ton Drive : rien n'est recopié dans Firebase.</p>
        <button type="button" className="bouton-secondaire" disabled={!!enCours} onClick={exporter}>Télécharger la sauvegarde de cette page</button>
        <h4>Journal</h4>
        {(page.journal || []).slice(0, 12).map((j) => <p key={j.leMs + j.texte} className="tb-note" style={{ margin: "2px 0" }}>{fmt(j.leMs)} · {j.texte}</p>)}
      </div>
    </>
  );
}
const libelleModele = (id) => modele(id).nom;

/* ---------- Liste des pages ---------- */
export default function PagesProAdmin({ univers = "pros" }) {
  const restos = univers === "restos";
  const pages = usePagesAdmin(univers);
  const autres = usePagesAdmin(restos ? "pros" : "restos"); // le compteur d'espace compte TOUTES les pages
  const fiches = useVitrineRestos();
  const dossiers = useDossiersPros();
  const categories = useCategoriesPros();
  const grille = useGrilleDigitalPro();
  const [vue, setVue] = useState({ nom: "liste" });
  const [filtre, setFiltre] = useState("toutes");
  const [info, setInfo] = useState("");
  const [enCours, setEnCours] = useState("");
  const fichierZip = useRef(null);
  const logosCopies = useRef(false);
  useEffect(() => {
    if (restos || logosCopies.current || !pages || !dossiers) return;
    logosCopies.current = true;
    copierLogosVersAnnuaire(pages, dossiers).catch(() => {});
  }, [pages, dossiers, restos]);
  // 4 déc. 2026 : arrivée depuis la fiche d'un pro (« 💼 Forfait, tarif, contrat et création de sa vitrine »)
  useEffect(() => {
    if (restos || !pages || !dossiers) return;
    let id = "";
    try { id = sessionStorage.getItem("rs-ouvrir-pro") || ""; sessionStorage.removeItem("rs-ouvrir-pro"); } catch { /* indisponible */ }
    if (!id) return;
    const p = pages.find((x) => x.proId === id && x.statut !== "archivee" && !x.demo) || pages.find((x) => x.proId === id && x.statut !== "archivee");
    setVue(p ? { nom: "editeur", id: p.id, onglet: "forfait" } : { nom: "nouvelle", proId: id });
  }, [pages, dossiers, restos]);
  if (!pages || !dossiers) return <p className="tb-note">Chargement…</p>;
  const dossierDe = (p) => dossiers.find((d) => d.id === p.proId);
  if (vue.nom === "nouvelle" && restos) return <NouvellePageResto fiches={fiches} pages={pages} onCree={(id) => setVue({ nom: "attente", id })} onAnnuler={() => setVue({ nom: "liste" })} />;
  if (vue.nom === "nouvelle") return <NouvellePage dossiers={dossiers} categories={categories} pages={pages} proDepart={vue.proId || ""} onCree={(id) => setVue({ nom: "attente", id, onglet: "forfait" })} onAnnuler={() => setVue({ nom: "liste" })} />;
  if (vue.nom === "attente" || vue.nom === "editeur") {
    const p = pages.find((x) => x.id === vue.id);
    if (!p) return <p className="tb-note">Ouverture de la page…</p>;
    return <Editeur key={p.id} univers={univers} pageInitiale={p} pages={pages} dossiers={dossiers} categories={categories} grille={grille} ongletDepart={vue.onglet || "contenu"} onRetour={() => setVue({ nom: "liste" })} />;
  }
  const filtrees = pages.filter((p) => (filtre === "toutes" ? p.statut !== "archivee" : filtre === "demo" ? p.demo : filtre === "preparation" ? STATUTS_PREPARATION.includes(p.statut) : p.statut === filtre));
  const dupliquer = async (p) => {
    const c = dupliquerPage(p, pages);
    await enregistrerPageAdmin(ajouterJournalPage(c, `Copie de « ${p.nom} »`));
    setVue({ nom: "attente", id: c.id });
  };
  const toutExporter = async () => {
    setEnCours("Préparation de la sauvegarde complète…");
    try { telecharger(await exporterPages(pages), `sauvegarde-pages-${restos ? "restaurants" : "pros"}-${aujourdhuiIsrael()}.zip`); } catch { setInfo("Sauvegarde impossible."); }
    setEnCours("");
  };
  const restaurer = async (f) => {
    if (!window.confirm("Restaurer cette sauvegarde ? Les pages qu'elle contient remplacent leur version actuelle (brouillon).")) return;
    setEnCours("Restauration…");
    try { const l = await restaurerSauvegarde(f); setInfo(`Restauré : ${l.join(", ") || "rien"}.`); } catch (e) { setInfo("Fichier illisible : " + (e && e.message ? e.message : "")); }
    setEnCours("");
  };
  return (
    <div className="pg-admin">
      <h2 style={{ marginTop: 0 }}>{restos ? "Pages des restaurants" : "Pages des professionnels"}</h2>
      <p className="tb-note">{restos ? "Crée et publie toi-même la page de chaque restaurant partenaire : son site de commande, ta carte en ligne ou son menu PDF. En ligne tout de suite, sans publication Netlify." : "Crée et publie toi-même les pages de tes clients (Référencement, Vitrine, Business, Pack Pro). Elles sont en ligne tout de suite, sans publication Netlify."}</p>
      <button type="button" className="pp-bouton" onClick={() => setVue({ nom: "nouvelle" })}>+ Créer une page</button>
      <div className="pg-filtres">
        {[["toutes", "En cours"], ["preparation", "En préparation"], ["publiee", "Publiées"], ["demo", "Démonstrations"], ["suspendue", "Suspendues"], ["archivee", "Archivées"]].map(([v, l]) => <button key={v} type="button" className={filtre === v ? "actif" : ""} onClick={() => setFiltre(v)}>{l}</button>)}
      </div>
      {!filtrees.length && <p className="tb-note">Aucune page ici.</p>}
      {filtrees.map((p) => {
        const d = dossierDe(p);
        const ab = d ? etatAbonnement(d.abonnement, aujourdhuiIsrael()) : null;
        return (
          <div key={p.id} className="pp-bloc pg-carte">
            <div className="pg-ligne" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ minWidth: 0 }}>
                <b>{p.nom || "Sans nom"}</b>{p.demo && <span className="pg-badge">démo</span>}
                <br /><small style={{ color: COULEUR_STATUT[p.statut] }}>● {libelleStatutPage(p.statut)}{modifsNonPubliees(p) ? " · modifs non publiées" : ""}</small>
                <br /><small className="tb-note">{restos ? "Restaurant" : d ? libelleFormule(d.formule) : "dossier introuvable"} · {modele(p.modele).nom} · {nombrePhotos(p)} photos ({enMo(poidsPhotos(p))})</small>
                {ab && ab.retard > 0 && <><br /><small style={{ color: "#e05a5a" }}>⚠️ {ab.retard} mois d'abonnement en retard</small></>}
                {enLigne(p) && <><br /><small><a href={lienPage(SITE_OFFICIEL, p.adresse)} target="_blank" rel="noopener noreferrer">/p/{p.adresse}</a></small></>}
              </div>
            </div>
            <div className="tb-actions">
              <button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={() => setVue({ nom: "editeur", id: p.id })}>Ouvrir</button>
              <button type="button" className="bouton-secondaire" onClick={() => dupliquer(p)}>Dupliquer</button>
            </div>
          </div>
        );
      })}
      <CompteurEspace pages={[...pages, ...(autres || [])]} />
      <div className="pp-bloc">
        <h3 style={{ marginTop: 0 }}>💾 Sauvegarde de toutes les pages</h3>
        <p className="tb-note">Un fichier ZIP avec les textes, les anciennes versions et toutes les photos, à garder dans ton iPhone (Fichiers) ou ton Google Drive. Conseillé une fois par semaine. Rien n'est recopié dans Firebase.</p>
        <div className="tb-actions">
          <button type="button" className="bouton-secondaire" disabled={!!enCours} onClick={toutExporter}>Télécharger la sauvegarde</button>
          <button type="button" className="bouton-secondaire" disabled={!!enCours} onClick={() => fichierZip.current && fichierZip.current.click()}>Restaurer une sauvegarde</button>
          <input ref={fichierZip} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) restaurer(f); }} />
        </div>
        {enCours && <p className="tb-note">⏳ {enCours}</p>}
        {info && <p className="tb-note">{info}</p>}
      </div>
    </div>
  );
}
