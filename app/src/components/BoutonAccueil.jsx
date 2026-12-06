import { useEffect, useState } from "react";

// 6 déc. 2026 (Rebecca, iPhone, appli installée : « le bouton pour revenir à l'accueil est caché par l'heure » et
// « là, il n'y a même pas de bouton pour revenir sur le site ») : un bouton « ← Accueil » toujours visible EN BAS
// à gauche de chaque page du site qui n'est pas l'accueil (le haut de l'écran est flouté par l'iPhone et l'appli
// installée n'a pas de bouton retour). Jamais dans l'admin, l'espace restaurant ou la signature d'un contrat.
const EXCLUS = /^#\/(admin|resto\/|signer\/|apercu\/)/;
const surRoute = () => { const h = window.location.hash || ""; return h.startsWith("#/") && h !== "#/" && !EXCLUS.test(h) && !/^#\/(nouvel|ancien)-accueil$/.test(h); };

export default function BoutonAccueil() {
  const [ecran, setEcran] = useState("accueil");
  const [route, setRoute] = useState(surRoute);
  useEffect(() => {
    const e = (ev) => setEcran((ev && ev.detail) || "accueil");
    const h = () => setRoute(surRoute());
    window.addEventListener("rs-ecran", e);
    window.addEventListener("hashchange", h);
    return () => { window.removeEventListener("rs-ecran", e); window.removeEventListener("hashchange", h); };
  }, []);
  if (EXCLUS.test(window.location.hash || "")) return null;
  if (!route && ecran === "accueil") return null;
  const accueil = () => {
    if (route) { window.location.replace(`${window.location.origin}/`); return; }
    window.dispatchEvent(new CustomEvent("rs-vers-accueil"));
    try { window.scrollTo(0, 0); } catch { /* rien */ }
  };
  return <button type="button" className="rs-accueil-flottant" onClick={accueil} aria-label="Retour à l'accueil">← Accueil</button>;
}
