import { useEffect, useState } from "react";
import { doc, onSnapshot, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { lireRegistre, lireReglagesClub } from "./pricing/club.js";

// CLUB PARTENAIRES - lecture et écriture Firebase (3 déc. 2026). Logique dans pricing/club.js.
// Aucune nouvelle règle Firebase : reglages/ (public, écrit par Rebecca), admin/ (Rebecca seule),
// prosComptes/{uid} (le pro lit le sien ; Rebecca seule écrit le résumé `club`).

const lireJson = (s) => {
  try {
    return s && s.exists() ? JSON.parse(s.data().json || "{}") : {};
  } catch {
    return {};
  }
};

export function useReglagesClub() {
  const [r, setR] = useState(null);
  useEffect(() => onSnapshot(doc(db, "reglages", "clubPartenaires"), (s) => setR(lireReglagesClub(lireJson(s))), () => setR(lireReglagesClub({}))), []);
  return r;
}
export const enregistrerReglagesClub = (reglages) => setDoc(doc(db, "reglages", "clubPartenaires"), { json: JSON.stringify(reglages), majLe: serverTimestamp() });

export function useRegistreClub(actif = true) {
  const [r, setR] = useState(null);
  useEffect(() => (actif ? onSnapshot(doc(db, "admin", "clubPartenaires"), (s) => setR(lireRegistre(lireJson(s))), () => setR(lireRegistre({}))) : undefined), [actif]);
  return r;
}
// Écriture sûre : la modification est calculée sur la version du serveur (deux téléphones ouverts en même temps)
export async function modifierRegistreClub(changer) {
  const ref = doc(db, "admin", "clubPartenaires");
  return runTransaction(db, async (t) => {
    const s = await t.get(ref);
    const res = changer(lireRegistre(lireJson(s)));
    if (res.erreur) throw new Error(res.erreur);
    t.set(ref, { json: JSON.stringify(res.registre), majLe: serverTimestamp() });
    return res;
  });
}
// Résumé du Club dans le compte de chaque pro (son tableau de bord) ; n'écrit que ce qui a changé
export async function synchroniserEspacesClub(comptes, resumes) {
  let n = 0;
  for (const c of comptes || []) {
    const r = resumes[c.proId];
    if (!r) continue;
    const json = JSON.stringify({ ...r, majLe: undefined });
    const ancien = (() => {
      try {
        return JSON.stringify({ ...JSON.parse(c.club || "{}"), majLe: undefined });
      } catch {
        return "";
      }
    })();
    if (json === ancien) continue;
    await setDoc(doc(db, "prosComptes", c.uid), { club: JSON.stringify(r) }, { merge: true });
    n++;
  }
  return n;
}
