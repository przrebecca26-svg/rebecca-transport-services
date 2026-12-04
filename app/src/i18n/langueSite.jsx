// LANGUE DU SITE PUBLIC (4 déc. 2026, liste finale point 4).
// - L'hébreu n'est proposé aux clientes que quand Rebecca l'active (Admin › Pages du site : reglages/langues.hebreuSite).
// - Rebecca peut l'essayer avant, en aperçu : lien « /?he=apercu » (mémorisé sur son téléphone seulement).
// - Choix de la cliente gardé sur son téléphone (même mémoire que l'annuaire des pros).
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase.js";
import { langueDepart, memoriserLangue } from "../pricing/prosTextes.js";
import { HE, MOTIFS_HE } from "./he.js";
import { creerTraducteur } from "./traducteur.js";

const CLE_APERCU = "rs-apercu-he";
const lireApercu = () => {
  try {
    const q = new URLSearchParams(window.location.search).get("he");
    if (q === "apercu") window.localStorage.setItem(CLE_APERCU, "1");
    if (q === "non") window.localStorage.removeItem(CLE_APERCU);
    return window.localStorage.getItem(CLE_APERCU) === "1";
  } catch { return false; }
};
let traducteur = null;
const ecouteurs = new Set();
let langueCourante = "fr";
export const langueDuSite = () => langueCourante;
export function appliquerLangue(l) {
  langueCourante = l === "he" ? "he" : "fr";
  const html = document.documentElement;
  html.lang = langueCourante;
  html.dir = langueCourante === "he" ? "rtl" : "ltr";
  html.classList.toggle("site-he", langueCourante === "he");
  if (!traducteur) traducteur = creerTraducteur(HE, MOTIFS_HE);
  if (langueCourante === "he") traducteur.demarrer(document.body);
  else traducteur.arreter(document.body);
  ecouteurs.forEach((f) => f(langueCourante));
}
// L'administration reste en français, de gauche à droite
const enAdmin = () => (/^#\/admin/.test(window.location.hash) || window.location.pathname.startsWith("/admin")) && !document.querySelector("[data-trad]");

export function useHebreuSite() {
  const [actif, setActif] = useState(false);
  useEffect(() => onSnapshot(doc(db, "reglages", "langues"), (s) => setActif(!!(s.exists() && s.data().hebreuSite === true)), () => setActif(false)), []);
  return actif;
}

// Bouton « עברית / Français », posé dans l'en-tête de l'accueil ; invisible tant que l'hébreu n'est pas ouvert
export function BoutonLangue({ className = "na-ic na-ic-admin" }) {
  const ouvert = useHebreuSite();
  const [apercu] = useState(lireApercu);
  const [l, setL] = useState(langueCourante);
  useEffect(() => { ecouteurs.add(setL); return () => ecouteurs.delete(setL); }, []);
  if (!ouvert && !apercu) return null;
  const autre = l === "he" ? "fr" : "he";
  return (
    <button type="button" className={className} data-notrad onClick={() => { memoriserLangue(autre); appliquerLangue(autre); }} aria-label={autre === "he" ? "עברית" : "Français"} lang={autre}>
      {autre === "he" ? "עברית" : "FR"}{apercu && !ouvert ? " ·test" : ""}
    </button>
  );
}

// Démarrage : langue mémorisée (ou celle du téléphone) si l'hébreu est ouvert ou en aperçu ; jamais dans l'admin
export function GardienLangue() {
  const ouvert = useHebreuSite();
  useEffect(() => {
    const regler = () => {
      const permis = (ouvert || lireApercu()) && !enAdmin();
      appliquerLangue(permis ? langueDepart() : "fr");
    };
    regler();
    window.addEventListener("hashchange", regler);
    return () => window.removeEventListener("hashchange", regler);
  }, [ouvert]);
  return null;
}

// 4 déc. 2026 : espace des professionnels (dans l'admin) : la langue choisie s'applique pendant qu'il est affiché
export function GardienLangueLocal() {
  const ouvert = useHebreuSite();
  useEffect(() => {
    if (ouvert || lireApercu()) appliquerLangue(langueDepart());
    return () => appliquerLangue("fr");
  }, [ouvert]);
  return null;
}

// 4 déc. 2026, 17 h 45 (Rebecca : « en aperçu hébreu, aucun moyen de revenir sur mon admin, j'ai dû fermer l'appli ») :
// bandeau toujours visible pendant l'aperçu (seulement sur son téléphone, jamais pour les clientes), en français,
// avec « ← Mon admin » (l'aperçu reste mémorisé) et « Quitter l'aperçu » (retour au français et à l'admin).
export function BandeauApercuHe() {
  const ouvert = useHebreuSite();
  const [apercu, setApercu] = useState(lireApercu);
  const [admin, setAdmin] = useState(enAdmin());
  useEffect(() => {
    const suivre = () => setAdmin(enAdmin());
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);
  if (!apercu || ouvert || admin) return null;
  const versAdmin = () => { window.location.href = "/#/admin"; };
  const quitter = () => {
    try { window.localStorage.removeItem(CLE_APERCU); } catch { /* rien */ }
    memoriserLangue("fr");
    appliquerLangue("fr");
    setApercu(false);
    versAdmin();
  };
  const bouton = { padding: "7px 12px", borderRadius: 999, border: "1px solid #c9967a", background: "#2a2024", color: "#f3d6dc", font: "700 13px system-ui, sans-serif" };
  return (
    <div data-notrad dir="ltr" lang="fr" role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", top: "calc(env(safe-area-inset-top, 0px) + 84px)", zIndex: 10000, display: "flex", gap: 6, alignItems: "center", padding: "6px 8px", borderRadius: 999, background: "rgba(20,18,20,.95)", boxShadow: "0 2px 12px rgba(0,0,0,.5)", whiteSpace: "nowrap" }}>
      <span style={{ color: "#f3d6dc", font: "600 12px system-ui, sans-serif" }}>Aperçu hébreu</span>
      <button type="button" style={bouton} onClick={versAdmin}>← Mon admin</button>
      <button type="button" style={bouton} onClick={quitter}>Quitter l'aperçu</button>
    </div>
  );
}
