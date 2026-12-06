import React, { Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import RetourAdmin from "./components/RetourAdmin.jsx";
import BoutonAccueil from "./components/BoutonAccueil.jsx";
import { BandeauApercuHe, GardienLangue } from "./i18n/langueSite.jsx";
import "./styles.css";
import { lireParrain } from "./pricing/suiteClient.js";
import { hashSansSuivi, sourceDepuis } from "./pricing/statsPros.js";

// 6 déc. 2026 : liens suivis (#/pro?s=whatsapp, #/pros/ID?s=insta…) — la provenance est notée pour les statistiques,
// puis le paramètre est retiré de l'adresse AVANT l'affichage, pour que la bonne page s'ouvre.
try {
  if (!sessionStorage.getItem("rs-source-visite")) {
    sessionStorage.setItem("rs-source-visite", sourceDepuis({ search: window.location.search, hash: window.location.hash, referrer: document.referrer, hote: window.location.host, ua: navigator.userAgent || "" }));
  }
} catch { /* navigation privée : la provenance sera « direct » */ }
try {
  const propre = hashSansSuivi(window.location.hash);
  if (propre !== window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search + propre);
} catch { /* adresse laissée telle quelle */ }

// 17 nov. 2026 : lien de parrainage (?parrain=...) garde 60 jours sur ce telephone
try {
  const p = lireParrain(window.location.search);
  if (p) localStorage.setItem("rs-parrain", JSON.stringify({ p, le: Date.now() }));
} catch {
  // stockage indisponible : pas de parrainage
}

// 17 nov. 2026, 15h37 : apres une publication, un telephone qui garde l'ancienne page demande des fichiers
// qui n'existent plus -> page blanche. On recharge une seule fois tout seul.
const recharger = () => {
  try {
    if (sessionStorage.getItem("rs-recharge")) return;
    sessionStorage.setItem("rs-recharge", "1");
  } catch {
    return;
  }
  window.location.reload();
};
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  recharger();
});
window.addEventListener("load", () => {
  setTimeout(() => {
    try {
      sessionStorage.removeItem("rs-recharge");
    } catch {
      // rien
    }
  }, 10000);
});

// Plus jamais de page blanche : en cas d'erreur, un message avec le detail et un bouton Recharger
class Filet extends React.Component {
  constructor(p) {
    super(p);
    this.state = { erreur: null };
  }
  static getDerivedStateFromError(erreur) {
    return { erreur };
  }
  componentDidCatch(erreur) {
    if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(erreur && erreur.message))) recharger();
  }
  render() {
    if (!this.state.erreur) return this.props.children;
    const texte = String((this.state.erreur && (this.state.erreur.stack || this.state.erreur.message)) || this.state.erreur).slice(0, 600);
    return (
      <div style={{ padding: 24, fontFamily: "system-ui, sans-serif", color: "#222", background: "#fff", minHeight: "100vh" }}>
        <h2>Oups, un souci d'affichage</h2>
        <p>Appuie sur « Recharger ». Si ça recommence, fais une capture de cet écran pour Claude.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: "12px 20px", fontSize: 16, borderRadius: 10, border: 0, background: "#e7a9b4", fontWeight: 700 }}>
          Recharger
        </button>
        <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, marginTop: 20, color: "#a33" }}>{texte}</pre>
      </div>
    );
  }
}

// 27 nov. 2026 (generateur de pages pros, lot 1) : rebeccaservices.com/p/ADRESSE = page d'un professionnel,
// #/apercu/JETON = apercu prive envoye au client. Elles s'ouvrent SEULES (sans l'appli Rebecca Services autour).
const cheminPage = /^\/p\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])\/?$/.exec(window.location.pathname) || /^#\/p\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])$/.exec(window.location.hash);
const jetonApercu = /^#\/apercu\/([A-Za-z0-9]{20,40})$/.exec(window.location.hash);
const PageEnLigne = lazy(() => import("./components/PageProPublique.jsx").then((m) => ({ default: m.PageEnLigne })));
const ApercuPrive = lazy(() => import("./components/PageProPublique.jsx").then((m) => ({ default: m.ApercuPrive })));
const attente = <p style={{ padding: 24, fontFamily: "system-ui, sans-serif" }}>Chargement…</p>;

createRoot(document.getElementById("root")).render(
  <Filet>
    {cheminPage ? (
      <Suspense fallback={attente}><PageEnLigne adresse={cheminPage[1]} /></Suspense>
    ) : jetonApercu ? (
      <Suspense fallback={attente}><ApercuPrive jeton={jetonApercu[1]} /></Suspense>
    ) : (
      <>
        <App />
        <BoutonAccueil />
        <RetourAdmin />
        <GardienLangue />
        <BandeauApercuHe />
      </>
    )}
  </Filet>
);

// 6 déc. 2026 (Rebecca) : chaque visite du site est comptée toute seule (pages, clics WhatsApp…, provenance),
// sans lien spécial. Chargé après l'affichage pour ne rien ralentir.
setTimeout(() => { import("./statsBase.js").then((m) => m.suivreSite()).catch(() => {}); }, 800);
