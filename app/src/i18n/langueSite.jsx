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
