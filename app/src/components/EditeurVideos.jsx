import { useState } from "react";
import { lireVideo, MAX_VIDEOS, PLATEFORMES_VIDEO } from "../pricing/videosVitrine.js";

// 4 déc. 2026 (Rebecca : vidéos dans la galerie, « toutes les options du moment que ça reste gratuit ») :
// la vidéo reste sur YouTube, Instagram, TikTok, Facebook ou Vimeo ; on colle seulement son lien (aucun stockage payant).
export default function EditeurVideos({ page, setPage }) {
  const videos = page.videos || [];
  const [url, setUrl] = useState("");
  const [legende, setLegende] = useState("");
  const [info, setInfo] = useState("");
  const ajouter = () => {
    const v = lireVideo(url);
    if (!v) return setInfo(`Ce lien n'est pas une vidéo ${PLATEFORMES_VIDEO}. Copie le lien de la vidéo elle-même (bouton « Partager » → « Copier le lien »).`);
    if (videos.length >= MAX_VIDEOS) return setInfo(`${MAX_VIDEOS} vidéos au maximum.`);
    setPage((p) => ({ ...p, videos: [...(p.videos || []), { url: url.trim(), legende: legende.trim() }] }));
    setUrl(""); setLegende(""); setInfo(`✓ Vidéo ${v.nom} ajoutée. Pense à enregistrer la page.`);
  };
  return (
    <>
      <h4>Vidéos ({videos.length} / {MAX_VIDEOS})</h4>
      <p className="tb-note">Gratuit : la vidéo reste sur {PLATEFORMES_VIDEO} et se lit directement sur la page. Sur l'appli de la plateforme : « Partager » → « Copier le lien », puis colle-le ici. Le compte doit être public.</p>
      <div className="pg-ligne" style={{ flexWrap: "wrap" }}>
        <input value={url} placeholder="https://www.instagram.com/reel/…" onChange={(e) => setUrl(e.target.value)} inputMode="url" />
        <input value={legende} maxLength={120} placeholder="Légende (facultatif)" onChange={(e) => setLegende(e.target.value)} />
        <button type="button" className="bouton-secondaire" disabled={!url.trim() || videos.length >= MAX_VIDEOS} onClick={ajouter}>+ Ajouter la vidéo</button>
      </div>
      {info && <p className="tb-note" role="status">{info}</p>}
      {videos.map((x, i) => {
        const v = lireVideo(x.url);
        return (
          <div key={x.url + i} className="pg-item">
            <div className="pg-item-int">
              <p className="tb-note" style={{ margin: 0 }}>▶ {v ? v.nom : "Lien"} · <a className="lien" href={x.url} target="_blank" rel="noopener noreferrer">ouvrir</a>{v && !v.embed ? " · s'ouvre sur la plateforme (lecture sur la page impossible avec ce lien)" : ""}</p>
              <input value={x.legende} maxLength={120} placeholder="Légende (facultatif)" onChange={(e) => setPage((p) => ({ ...p, videos: p.videos.map((y, j) => (j === i ? { ...y, legende: e.target.value } : y)) }))} />
              <div className="tb-actions">
                <button type="button" className="bouton-secondaire" disabled={i === 0} onClick={() => setPage((p) => { const l = [...p.videos]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; return { ...p, videos: l }; })}>↑</button>
                <button type="button" className="bouton-secondaire" disabled={i === videos.length - 1} onClick={() => setPage((p) => { const l = [...p.videos]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; return { ...p, videos: l }; })}>↓</button>
                <button type="button" className="bouton-secondaire" onClick={() => setPage((p) => ({ ...p, videos: p.videos.filter((_, j) => j !== i) }))}>Supprimer</button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
