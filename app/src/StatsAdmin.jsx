import { useMemo, useState } from "react";
import { useStatsEvenements } from "./statsBase.js";
import { useCategoriesPros, useDossiersPros, useStatsPros } from "./prosBase.js";
import { usePagesAdmin } from "./pagesProBase.js";
import { SOURCES, TYPES, agregerSite, agregerStats, liensSuivis, messageBilanPro, nomPage, pct } from "./pricing/statsPros.js";
import { lienWhatsApp } from "./pricing/navigation.js";

// STATISTIQUES (4 déc. 2026, Rebecca 14 h 12) : vues et clics de l'annuaire et des vitrines, par catégorie,
// par partenaire, avec la provenance (pub Insta, Facebook, lien perso…). Bilan envoyé au pro par Rebecca elle-même.
const jour = (d) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
const PERIODES = [
  { v: "7", l: "7 derniers jours" },
  { v: "30", l: "30 derniers jours" },
  { v: "mois", l: "Ce mois-ci" },
  { v: "precedent", l: "Mois dernier" },
  { v: "tout", l: "Depuis le début" },
];
function bornes(v) {
  const auj = jour(new Date());
  if (v === "7" || v === "30") return { du: jour(new Date(Date.now() - (Number(v) - 1) * 86400000)), au: auj };
  if (v === "mois") return { du: `${auj.slice(0, 7)}-01`, au: auj };
  if (v === "precedent") {
    const d = new Date(`${auj.slice(0, 7)}-01T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const m = d.toISOString().slice(0, 7);
    return { du: `${m}-01`, au: `${m}-31` };
  }
  return { du: "2026-12-01", au: auj };
}
const nomSource = (v) => (SOURCES.find((s) => s.v === v) || {}).l || v;
const Barres = ({ obj, noms, total }) => (
  <div>
    {Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
      <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, margin: "3px 0" }}>
        <span style={{ flex: "0 0 46%", fontSize: 14 }}>{noms(k)}</span>
        <span style={{ flex: 1, background: "#2a2226", borderRadius: 6, height: 12, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: pct(n, total), background: "#e7a9b4" }} /></span>
        <b style={{ minWidth: 64, textAlign: "right", fontSize: 14 }}>{n} · {pct(n, total)}</b>
      </div>
    ))}
  </div>
);

export default function StatsAdmin() {
  const [periode, setPeriode] = useState("30");
  const [choisi, setChoisi] = useState("");
  const [info, setInfo] = useState("");
  const { du, au } = bornes(periode);
  const evts = useStatsEvenements(bornes("tout").du);
  const dossiers = useDossiersPros();
  const categories = useCategoriesPros();
  const pages = usePagesAdmin("pros");
  const anciens = useStatsPros(true);
  const adresses = useMemo(() => Object.fromEntries((pages || []).filter((p) => p.proId).map((p) => [p.adresse, p.proId])), [pages]);
  const stats = useMemo(() => agregerStats(evts || [], { adresses, dossiers: dossiers || [], du, au }), [evts, adresses, dossiers, du, au]);
  const site = useMemo(() => agregerSite(evts || [], { du, au }), [evts, du, au]);
  if (evts === null || !dossiers) return <p className="tb-note">Chargement des statistiques…</p>;
  const nomPro = (id) => ((dossiers || []).find((d) => d.id === id) || {}).nomCommercial || (id.startsWith("page:") ? `Page /p/${id.slice(5)}` : id);
  const nomCat = (id) => ((categories || []).find((c) => c.id === id) || {}).nom || (id === "autre" ? "Autres" : id);
  const nomType = (v) => { const t = TYPES.find((x) => x.v === v); return t ? `${t.ic} ${t.l}` : v; };
  const totalEvts = Object.values(stats.total.types).reduce((s, n) => s + n, 0);
  const vues = stats.total.types.vue || 0;
  const clics = totalEvts - vues;
  const libPeriode = (PERIODES.find((x) => x.v === periode) || {}).l || "";

  if (choisi) {
    const d = (dossiers || []).find((x) => x.id === choisi) || { id: choisi };
    const l = stats.lignes.find((x) => x.proId === choisi) || { types: {}, sources: {}, lieux: {}, croise: {}, jours: {}, vues: 0, clics: 0, total: 0 };
    const page = (pages || []).find((p) => p.proId === choisi && p.statut !== "archivee");
    const avis = page ? (page.avis || []).length : 0;
    const tel = d.whatsapp || d.telephone;
    const msg = messageBilanPro({ prenom: d.prenom, nomCommercial: d.nomCommercial, ligne: l, periode: libPeriode.toLowerCase(), avis });
    const liens = liensSuivis({ adresseVitrine: page && page.statut === "publiee" ? page.adresse : "", proId: choisi });
    const ancien = anciens[choisi] || {};
    const copier = (t) => { try { navigator.clipboard.writeText(t); setInfo("✓ Copié"); } catch { setInfo("Copie impossible."); } };
    return (
      <div>
        <button type="button" className="tdb-retour" onClick={() => { setChoisi(""); setInfo(""); }}>← Toutes les statistiques</button>
        <h2 style={{ margin: "8px 0" }}>{nomPro(choisi)}</h2>
        <p className="tb-note">{libPeriode} · 👁 {l.vues} vues · 👆 {l.clics} clics{avis ? ` · ⭐ ${avis} avis affichés` : ""} · annuaire {l.lieux.annuaire || 0} / vitrine {l.lieux.vitrine || 0}</p>
        <div className="pp-bloc"><b>Ce qu'ils ont fait</b>{Object.keys(l.types).length ? <Barres obj={l.types} noms={nomType} total={l.total} /> : <p className="tb-note">Rien sur cette période.</p>}</div>
        <div className="pp-bloc"><b>D'où ils viennent</b>{Object.keys(l.sources).length ? <Barres obj={l.sources} noms={nomSource} total={l.total} /> : <p className="tb-note">Rien sur cette période.</p>}</div>
        {Object.keys(l.croise).length > 0 && (
          <div className="pp-bloc"><b>Détail (action × provenance)</b>
            {Object.entries(l.croise).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [t, s] = k.split("|"); return <p key={k} className="tb-note" style={{ margin: "2px 0" }}>{nomType(t)} · {nomSource(s)} : <b>{n}</b></p>; })}
          </div>
        )}
        {(ancien.visites || ancien.whatsapp) ? <p className="tb-note">Compteurs depuis l'ouverture de l'annuaire (avant le détail par provenance) : 👁 {ancien.visites || 0} · 💬 {ancien.whatsapp || 0} · 📅 {ancien.rdv || 0} · 🔗 {ancien.partages || 0}</p> : null}
        <div className="pp-bloc">
          <b>📤 Envoyer son bilan au pro</b>
          <p className="tb-note">Rien ne part tout seul : tu relis, puis tu envoies.</p>
          <textarea readOnly value={msg} rows={10} style={{ width: "100%" }} />
          <div className="tb-actions">
            {tel && <a className="pp-bouton" style={{ marginTop: 0 }} href={lienWhatsApp(tel, msg)} target="_blank" rel="noopener noreferrer">💬 Envoyer sur WhatsApp</a>}
            <button type="button" className="bouton-secondaire" onClick={() => copier(msg)}>📋 Copier</button>
          </div>
        </div>
        <div className="pp-bloc">
          <b>🔗 Liens suivis</b>
          <p className="tb-note">Mets ces liens dans tes pubs et tes publications : chaque visite est rangée sous la bonne provenance. Le « lien perso » est celui à donner au pro pour ses propres partages.</p>
          {liens.map((x) => (
            <div key={x.s} className="tb-note" style={{ borderTop: "1px solid #3a3034", padding: "6px 0" }}>
              <b>{x.l}</b>
              <div className="tb-actions">
                {x.vitrine && <button type="button" className="bouton-secondaire" onClick={() => copier(x.vitrine)}>Copier le lien de sa vitrine</button>}
                <button type="button" className="bouton-secondaire" onClick={() => copier(x.annuaire)}>Copier le lien de sa fiche (annuaire)</button>
              </div>
            </div>
          ))}
        </div>
        {info && <p className="tb-note" role="status">{info}</p>}
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>📊 Statistiques</h2>
      <label className="champ"><span>Période</span><select value={periode} onChange={(e) => setPeriode(e.target.value)}>{PERIODES.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>
      <p className="tb-note">Tes propres visites (téléphone connecté à l'admin) ne comptent pas. Tout le site est compté depuis le 6 déc. 2026 ; l'annuaire et les vitrines depuis le 4 déc. 2026.</p>
      <div className="pp-bloc">
        <b>🌐 Tout le site</b>
        <p className="tb-note" style={{ marginTop: 2 }}>Chaque personne qui ouvre le site, tout seul, sans lien spécial. Instagram, Facebook et TikTok sont reconnus automatiquement.</p>
        <p style={{ margin: "4px 0" }}>🌐 <b>{site.visites}</b> visites · 📄 <b>{site.pagesVues}</b> pages vues · 💬 <b>{site.clics.whatsapp || 0}</b> WhatsApp · 📞 <b>{site.clics.appel || 0}</b> appels{site.clics.rdv ? ` · 📅 ${site.clics.rdv} rendez-vous` : ""}{site.clics.itineraire ? ` · 🧭 ${site.clics.itineraire} itinéraires` : ""}</p>
        {site.visites ? (<><p className="tb-note" style={{ margin: "8px 0 2px" }}><b>D'où viennent les visiteurs</b></p><Barres obj={site.sources} noms={nomSource} total={site.visites} /></>) : <p className="tb-note">Pas encore de visite comptée sur cette période.</p>}
        {site.pagesVues > 0 && (<><p className="tb-note" style={{ margin: "8px 0 2px" }}><b>Pages les plus vues</b></p><Barres obj={Object.fromEntries(Object.entries(site.pages).sort((a, b) => b[1] - a[1]).slice(0, 12))} noms={nomPage} total={site.pagesVues} /></>)}
        {Object.keys(site.jours).length > 1 && (<><p className="tb-note" style={{ margin: "8px 0 2px" }}><b>Visites par jour</b></p>{Object.entries(site.jours).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14).map(([j, n]) => <p key={j} className="tb-note" style={{ margin: "1px 0" }}>{j.split("-").reverse().join("/")} : <b>{n}</b></p>)}</>)}
      </div>
      <h3 style={{ margin: "18px 0 6px" }}>🤝 Annuaire et vitrines des partenaires</h3>
      <div className="pp-bloc"><b>En bref</b><p style={{ margin: "4px 0" }}>👁 <b>{vues}</b> vues · 👆 <b>{clics}</b> clics{vues ? ` · ${pct(clics, vues)} de clics par vue` : ""} · annuaire {stats.total.lieux.annuaire || 0} / vitrines {stats.total.lieux.vitrine || 0}</p></div>
      <div className="pp-bloc"><b>Ce qu'ils ont fait</b>{totalEvts ? <Barres obj={stats.total.types} noms={nomType} total={totalEvts} /> : <p className="tb-note">Pas encore de données sur cette période.</p>}</div>
      <div className="pp-bloc"><b>D'où ils viennent</b>{totalEvts ? <Barres obj={stats.total.sources} noms={nomSource} total={totalEvts} /> : <p className="tb-note">—</p>}</div>
      <div className="pp-bloc"><b>Par catégorie</b>{Object.keys(stats.parCategorie).length ? Object.entries(stats.parCategorie).sort((a, b) => b[1].total - a[1].total).map(([c, x]) => <p key={c} className="tb-note" style={{ margin: "2px 0" }}>{nomCat(c)} : 👁 {x.types.vue || 0} · 👆 {x.total - (x.types.vue || 0)}</p>) : <p className="tb-note">—</p>}</div>
      <div className="pp-bloc">
        <b>Par partenaire</b>
        <p className="tb-note">Touche un partenaire pour le détail, ses liens suivis et le bilan à lui envoyer.</p>
        {[...(dossiers || []).filter((d) => !d.demo && d.statut === "accepte").map((d) => d.id), ...stats.lignes.map((l) => l.proId)].filter((v, i, a) => a.indexOf(v) === i).map((id) => {
          const l = stats.lignes.find((x) => x.proId === id) || { vues: 0, clics: 0, types: {}, meilleureSource: "" };
          const page = (pages || []).find((p) => p.proId === id && p.statut !== "archivee");
          const avis = page ? (page.avis || []).length : 0;
          return (
            <button key={id} type="button" className="bouton-secondaire" style={{ display: "block", width: "100%", textAlign: "left", margin: "6px 0" }} onClick={() => setChoisi(id)}>
              <b>{nomPro(id)}</b><br />
              <small>👁 {l.vues} · 💬 {l.types.whatsapp || 0} · 📞 {l.types.appel || 0} · 📅 {l.types.rdv || 0} · 📸 {(l.types.reseaux || 0) + (l.types.catalogue || 0)}{avis ? ` · ⭐ ${avis} avis` : ""}{l.meilleureSource ? ` · surtout ${nomSource(l.meilleureSource)}` : ""}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
