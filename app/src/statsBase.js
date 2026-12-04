import { useEffect, useState } from "react";
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { evenement, sourceDepuis } from "./pricing/statsPros.js";

// STATISTIQUES DES PARTENAIRES (4 déc. 2026) — événements anonymes (règles v47). Voir pricing/statsPros.js.
// La source est fixée à l'arrivée sur le site (1re page de la visite) et gardée pour toute la visite.
const CLE = "rs-source-visite";
export function sourceVisite() {
  try {
    const deja = sessionStorage.getItem(CLE);
    if (deja) return deja;
    const s = sourceDepuis({ search: window.location.search, hash: window.location.hash, referrer: document.referrer, hote: window.location.host });
    sessionStorage.setItem(CLE, s);
    return s;
  } catch {
    return "direct";
  }
}
const jourIsrael = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
const estAdminLocal = () => { try { return /\/admin/.test(window.location.pathname) || localStorage.getItem("rs-ne-pas-compter") === "1"; } catch { return false; } };
// Une seule vue par fiche et par visite ; les clics comptent chacun (au plus 20 par fiche et par visite)
export function compterEvenement(lieu, ref, type) {
  if (estAdminLocal()) return;
  const e = evenement({ lieu, ref, type, source: sourceVisite(), jour: jourIsrael() });
  if (!e) return;
  try {
    const cle = `rs-stat-${lieu}-${ref}-${type}`;
    const n = Number(sessionStorage.getItem(cle) || 0);
    if ((type === "vue" && n >= 1) || n >= 20) return;
    sessionStorage.setItem(cle, String(n + 1));
  } catch { /* stockage indisponible : on compte quand même */ }
  addDoc(collection(db, "statsEvenements"), { ...e, creeLe: serverTimestamp() }).catch(() => {});
}
export function useStatsEvenements(du) {
  const [l, setL] = useState(null);
  useEffect(() => onSnapshot(query(collection(db, "statsEvenements"), where("jour", ">=", du)), (s) => setL(s.docs.map((x) => x.data())), () => setL([])), [du]);
  return l;
}
