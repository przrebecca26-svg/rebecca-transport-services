// VIDÉOS DANS LA GALERIE DES VITRINES (4 déc. 2026, 17 h 50, Rebecca : « rajoute toutes les options possibles
// du moment que ça reste gratuit »). Aucune vidéo n'est stockée chez nous (le stockage de fichiers Firebase est payant) :
// le pro met sa vidéo sur YouTube, Instagram, TikTok, Facebook ou Vimeo (gratuit), et on colle le lien ici.
// La vidéo est lue directement sur la vitrine (lecteur de la plateforme) ; si la plateforme refuse, un bouton ouvre la vidéo.
export const MAX_VIDEOS = 6;
export const PLATEFORMES_VIDEO = "YouTube, Instagram, TikTok, Facebook ou Vimeo";

const ok = (u) => { try { const x = new URL(String(u || "").trim()); return x.protocol === "https:" ? x : null; } catch { return null; } };
const id = (s) => (/^[A-Za-z0-9_-]{5,40}$/.test(s || "") ? s : "");

// { plateforme, nom, embed, lien, vertical } ou null si le lien n'est pas une vidéo d'une plateforme acceptée
export function lireVideo(url) {
  const u = ok(url);
  if (!u) return null;
  const h = u.hostname.replace(/^(www\.|m\.)/, "");
  const lien = u.href;
  if (h === "youtu.be" || h === "youtube.com" || h === "youtube-nocookie.com") {
    const shorts = u.pathname.match(/^\/shorts\/([^/?]+)/);
    const v = id(h === "youtu.be" ? u.pathname.slice(1).split("/")[0] : shorts ? shorts[1] : u.searchParams.get("v") || (u.pathname.match(/^\/(?:embed|live)\/([^/?]+)/) || [])[1]);
    return v ? { plateforme: "youtube", nom: "YouTube", embed: `https://www.youtube-nocookie.com/embed/${v}`, lien, vertical: !!shorts } : null;
  }
  if (h === "vimeo.com") {
    const v = (u.pathname.match(/^\/(\d{5,12})/) || [])[1];
    return v ? { plateforme: "vimeo", nom: "Vimeo", embed: `https://player.vimeo.com/video/${v}`, lien, vertical: false } : null;
  }
  if (h === "instagram.com") {
    const m = u.pathname.match(/^\/(?:[^/]+\/)?(p|reel|reels|tv)\/([^/?]+)/);
    if (!m || !id(m[2])) return null;
    const t = m[1] === "reels" ? "reel" : m[1];
    return { plateforme: "instagram", nom: "Instagram", embed: `https://www.instagram.com/${t}/${m[2]}/embed`, lien, vertical: true };
  }
  if (h === "tiktok.com") {
    const v = (u.pathname.match(/\/video\/(\d{8,25})/) || [])[1];
    return v ? { plateforme: "tiktok", nom: "TikTok", embed: `https://www.tiktok.com/embed/v2/${v}`, lien, vertical: true } : { plateforme: "tiktok", nom: "TikTok", embed: "", lien, vertical: true };
  }
  if (h === "facebook.com" || h === "fb.watch") {
    const video = h === "fb.watch" || /\/(videos|reel|watch)\b/.test(u.pathname) || u.searchParams.get("v");
    if (!video) return null;
    return { plateforme: "facebook", nom: "Facebook", embed: h === "fb.watch" ? "" : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(lien)}&show_text=false`, lien, vertical: /\/reel\//.test(u.pathname) };
  }
  return null;
}

export function lireVideos(liste) {
  return (Array.isArray(liste) ? liste : [])
    .map((x) => ({ url: String((x && x.url) || "").trim().slice(0, 400), legende: String((x && x.legende) || "").trim().slice(0, 120) }))
    .filter((x) => lireVideo(x.url))
    .slice(0, MAX_VIDEOS);
}
