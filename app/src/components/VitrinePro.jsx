import EditeurVideos from "./EditeurVideos.jsx";
import { useEffect, useState } from "react";
import { CHAMPS_PRO, MAX_GALERIE, MAX_PRODUITS, editionDepuisPage, lireEdition } from "../pricing/pagesPro.js";
import { ajouterPhotoPro, lirePublique, publierEditionPro, useEditionPro, usePhoto } from "../pagesProBase.js";

// MA VITRINE (espace d'un professionnel en formule Business ou Pack Pro) - décisions de Rebecca du 3 déc. 2026, 19 h 03
// Le pro gère lui-même : descriptions, horaires, informations commerciales, tarifs, prestations et produits, photos
// (logo, couverture, galerie). Il ne voit ni ne change jamais sa formule, ses modules, son abonnement, son badge,
// ses droits ni les notes de Rebecca. Chaque enregistrement publie la page tout de suite, garde la version précédente
// (5 versions, restaurables) et refuse d'écraser une modification plus récente faite sur un autre appareil.
const LIBELLES = {
  specialite: "Spécialité (sous le nom)", accroche: "Phrase d'accroche", presentation: "Présentation", tarifsTexte: "Tarifs (texte libre)",
  horaires: "Horaires", adressePostale: "Adresse", zone: "Zone d'intervention / de livraison", telephone: "Téléphone", whatsapp: "WhatsApp",
  messageWhatsApp: "Message WhatsApp proposé aux clients", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", siteWeb: "Site internet (https://…)",
  livraison: "Livraison et retrait", infos: "Informations complémentaires", lienRdv: "Lien de prise de rendez-vous (https://…)",
};
const LONGS = ["presentation", "tarifsTexte", "horaires", "livraison", "infos"];

function Photo({ id, onRetirer, label }) {
  const src = usePhoto(id);
  if (!id) return null;
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", margin: 4 }}>
      {src ? <img src={src} alt={label || ""} style={{ width: 92, height: 92, objectFit: "cover", borderRadius: 10 }} /> : <span style={{ width: 92, height: 92, background: "#222", borderRadius: 10 }} />}
      {onRetirer && <button type="button" className="bouton-secondaire" style={{ padding: "4px 10px", marginTop: 4 }} onClick={onRetirer}>Retirer</button>}
    </span>
  );
}

export default function VitrinePro({ compte, nom }) {
  const droits = compte.droits || {};
  const edition = useEditionPro(compte.proId);
  const [f, setF] = useState(null);
  const [base, setBase] = useState(null);
  const [info, setInfo] = useState("");
  const [enCours, setEnCours] = useState("");
  useEffect(() => {
    if (edition === undefined || f) return;
    if (edition) { setF(edition.edition); setBase(edition.majLeMs); return; }
    lirePublique(droits.adresse).then((pub) => { setF(pub ? editionDepuisPage(pub) : null); setBase(null); }, () => setF(null));
  }, [edition]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!droits.edition) return <div className="pp-bloc"><h3>🖼 Ma vitrine</h3><p className="tb-note">La gestion de ta vitrine est comprise dans les formules Business et Pack Pro, une fois ta page en ligne. Parle-en à Rebecca.</p></div>;
  if (edition === undefined || f === undefined) return <div className="pp-bloc"><p className="tb-note">Chargement…</p></div>;
  if (!f) return <div className="pp-bloc"><p className="tb-note">Ta page n'est pas encore en ligne : Rebecca la prépare et la publie, puis tu pourras la gérer ici.</p></div>;
  const set = (k, v) => setF({ ...f, [k]: v });
  const envoyer = async (fichiers, type, placer) => {
    const ids = [];
    for (let i = 0; i < fichiers.length; i++) {
      setEnCours(`Photo ${i + 1} sur ${fichiers.length}…`);
      try { ids.push((await ajouterPhotoPro(fichiers[i], droits.pageId, type)).id); } catch (e) { setInfo(`Une photo n'a pas pu être ajoutée${e && e.message ? ` : ${e.message}` : ""}.`); }
    }
    setEnCours("");
    if (ids.length) setF((x) => placer(x, ids));
  };
  const publier = async (contenu = f, message = "✓ Enregistré et en ligne.") => {
    setEnCours("Publication…");
    try {
      const quand = await publierEditionPro({ proId: compte.proId, adresse: droits.adresse, edition: contenu, base, auteur: nom });
      setBase(quand);
      setF(contenu);
      setInfo(message);
    } catch (e) {
      setInfo(e && e.message === "CONFLIT" ? "⚠️ Ta vitrine a été modifiée sur un autre appareil (ou par Rebecca) : recharge la page avant de continuer. Rien n'a été écrasé." : `Enregistrement impossible${e && e.message ? ` : ${e.message}` : ""}.`);
    }
    setEnCours("");
  };
  const versions = ((edition && edition.versions) || []).map((j) => lireEdition(j));
  const produits = f.produits || [];
  return (
    <>
      <div className="pp-bloc">
        <h3>🖼 Ma vitrine</h3>
        <p className="tb-note">Tes changements sont en ligne dès que tu touches « Enregistrer et publier ». La présentation de la page (modèle, couleurs, rubriques) reste réglée par Rebecca.</p>
        <a className="bouton-secondaire" href={`https://rebeccaservices.com/p/${droits.adresse}`} target="_blank" rel="noopener noreferrer">👁 Voir ma page</a>
      </div>
      <div className="pp-bloc">
        <h4>Textes et informations</h4>
        {CHAMPS_PRO.filter((k) => LIBELLES[k]).map((k) => (
          <label key={k} className="champ"><span>{LIBELLES[k]}</span>
            {LONGS.includes(k) ? <textarea rows={4} value={f[k] || ""} onChange={(e) => set(k, e.target.value)} /> : <input value={f[k] || ""} onChange={(e) => set(k, e.target.value)} />}
          </label>
        ))}
      </div>
      <div className="pp-bloc">
        <h4>Photos</h4>
        <p className="tb-note">Logo</p>
        <Photo id={f.logo} label="Logo" onRetirer={f.logo ? () => set("logo", "") : null} />
        <label className="bouton-secondaire" style={{ display: "inline-block" }}>Choisir le logo<input type="file" accept="image/*" hidden onChange={(e) => envoyer([...e.target.files], "logo", (x, ids) => ({ ...x, logo: ids[0] }))} /></label>
        <p className="tb-note">Photo de couverture</p>
        <Photo id={f.couverture} label="Couverture" onRetirer={f.couverture ? () => set("couverture", "") : null} />
        <label className="bouton-secondaire" style={{ display: "inline-block" }}>Choisir la couverture<input type="file" accept="image/*" hidden onChange={(e) => envoyer([...e.target.files], "photo", (x, ids) => ({ ...x, couverture: ids[0] }))} /></label>
        <p className="tb-note">Galerie ({(f.galerie || []).length} / {MAX_GALERIE})</p>
        <div>{(f.galerie || []).map((g, i) => <Photo key={g.photo + i} id={g.photo} onRetirer={() => set("galerie", f.galerie.filter((_, n) => n !== i))} />)}</div>
        {(f.galerie || []).length < MAX_GALERIE && <label className="bouton-secondaire" style={{ display: "inline-block" }}>+ Ajouter des photos<input type="file" accept="image/*" multiple hidden onChange={(e) => envoyer([...e.target.files].slice(0, MAX_GALERIE - (f.galerie || []).length), "photo", (x, ids) => ({ ...x, galerie: [...(x.galerie || []), ...ids.map((id) => ({ photo: id, legende: "" }))] }))} /></label>}
        <EditeurVideos page={f} setPage={setF} />
      </div>
      <div className="pp-bloc">
        <h4>Prestations, produits et tarifs ({produits.length} / {MAX_PRODUITS})</h4>
        {produits.map((p, i) => (
          <div key={i} className="pp-bloc" style={{ margin: "6px 0", padding: 10 }}>
            <label className="champ"><span>Nom</span><input value={p.nom || ""} onChange={(e) => set("produits", produits.map((x, n) => (n === i ? { ...x, nom: e.target.value } : x)))} /></label>
            <label className="champ"><span>Prix (texte, ex. « 150 ₪ » ou « sur devis »)</span><input value={p.prix || ""} onChange={(e) => set("produits", produits.map((x, n) => (n === i ? { ...x, prix: e.target.value } : x)))} /></label>
            <label className="champ"><span>Description</span><textarea rows={2} value={p.description || ""} onChange={(e) => set("produits", produits.map((x, n) => (n === i ? { ...x, description: e.target.value } : x)))} /></label>
            <label className="case"><input type="checkbox" checked={p.disponible !== false} onChange={(e) => set("produits", produits.map((x, n) => (n === i ? { ...x, disponible: e.target.checked } : x)))} /><span>Disponible</span></label>
            <Photo id={p.photo} onRetirer={p.photo ? () => set("produits", produits.map((x, n) => (n === i ? { ...x, photo: "" } : x))) : null} />
            <div className="tb-actions">
              <label className="bouton-secondaire">Photo<input type="file" accept="image/*" hidden onChange={(e) => envoyer([...e.target.files], "photo", (x, ids) => ({ ...x, produits: x.produits.map((y, n) => (n === i ? { ...y, photo: ids[0] } : y)) }))} /></label>
              {i > 0 && <button type="button" className="bouton-secondaire" onClick={() => { const l = [...produits]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set("produits", l); }}>↑</button>}
              <button type="button" className="bouton-secondaire" onClick={() => window.confirm("Supprimer cette prestation ?") && set("produits", produits.filter((_, n) => n !== i))}>Supprimer</button>
            </div>
          </div>
        ))}
        {produits.length < MAX_PRODUITS && <button type="button" className="bouton-secondaire" onClick={() => set("produits", [...produits, { nom: "", prix: "", description: "", photo: "", disponible: true }])}>+ Ajouter une prestation ou un produit</button>}
      </div>
      <div className="pp-bloc" style={{ position: "sticky", bottom: 0 }}>
        <button type="button" className="pp-bouton" disabled={!!enCours} onClick={() => publier()}>{enCours || "Enregistrer et publier"}</button>
        {info && <p className="tb-note" role="status">{info}</p>}
      </div>
      {versions.length > 0 && (
        <details className="pp-bloc">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>↩️ Revenir à une version précédente ({versions.length})</summary>
          <p className="tb-note">En cas d'erreur : la version choisie est remise en ligne (la version actuelle est gardée elle aussi).</p>
          {versions.map((v, i) => <button key={i} type="button" className="bouton-secondaire" style={{ display: "block", margin: "4px 0" }} onClick={() => window.confirm("Remettre cette version en ligne ?") && publier({ ...f, ...v }, "✓ Version précédente remise en ligne.")}>Version {i + 1} {i === 0 ? "(la plus récente)" : ""} · {(v.presentation || v.accroche || "").slice(0, 40)}…</button>)}
        </details>
      )}
    </>
  );
}
