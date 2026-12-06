import { useEffect, useState } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { lireProgrammes } from "./pricing/programmesClients.js";

// 6 déc. 2026 : réglages du parrainage des particuliers et de la fidélité des restaurants (reglages/programmesClients,
// public, écrit par Rebecca : mêmes règles que reglages/clubPartenaires, aucune nouvelle règle Firebase).
const lire = (s) => {
  try { return s && s.exists() ? JSON.parse(s.data().json || "{}") : {}; } catch { return {}; }
};
export function useProgrammes() {
  const [r, setR] = useState(() => lireProgrammes({}));
  useEffect(() => onSnapshot(doc(db, "reglages", "programmesClients"), (s) => setR(lireProgrammes(lire(s))), () => setR(lireProgrammes({}))), []);
  return r;
}
export const enregistrerProgrammes = (r) => setDoc(doc(db, "reglages", "programmesClients"), { json: JSON.stringify(lireProgrammes(r)), majLe: serverTimestamp() });
