// CONNEXION FIREBASE - Rebecca Transport & Services
// Ces identifiants ne sont PAS secrets (ils sont visibles dans tout site Firebase).
// La securite repose sur la connexion administrateur et les regles Firestore.

import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentSingleTabManager, connectFirestoreEmulator } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDZOjiRg9tgHo620Dqw1PYJuBciJ80Enmg",
  authDomain: "rebecca-transport.firebaseapp.com",
  projectId: "rebecca-transport",
  storageBucket: "rebecca-transport.firebasestorage.app",
  messagingSenderId: "856152408861",
  appId: "1:856152408861:web:edac23bd3a69ff4d6a97f4",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
// 19 nov. 2026, 15h42 : les enregistrements faits sans réseau sont gardés dans le téléphone (même si l'appli est
// fermée) et envoyés au retour du réseau. Sans cela, un paiement noté sans réseau pouvait se perdre.
// 24 nov. 2026 : si localStorage est refusé (certains navigateurs / modes privés / iframe), on tombe
// automatiquement en mode mémoire pour éviter l'écran « Oups, un souci d'affichage ».
// 25 nov. 2026 (écran « Oups » sur un autre téléphone : « Failed to read the 'localStorage' property ») : l'erreur
// arrive APRES l'initialisation, le try/catch ne la voit pas. On teste donc le stockage AVANT de choisir le cache.
function stockageOk() {
  try {
    const k = "__rs_test__";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return typeof indexedDB !== "undefined";
  } catch {
    return false;
  }
}
let base;
if (!stockageOk()) base = getFirestore(app);
else try {
  // 22 nov. 2026, 12h31 (Rebecca : « ça reste bloqué sur chargement ») : avec le partage entre onglets, si l'appli est
  // aussi ouverte ailleurs (onglet Safari en veille, ancienne fenêtre), iOS endort cet onglet et TOUT reste bloqué en
  // attendant lui. Maintenant, la fenêtre ouverte en dernier prend la main ; les autres continuent sans mémoire hors ligne.
  base = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentSingleTabManager({ forceOwnership: true }) }) });
} catch (e) {
  console.warn("Firestore persistent cache unavailable, fallback to memory:", e && e.message);
  base = getFirestore(app);
}
// Contrôles visuels de Claude seulement (construction avec VITE_EMULATEUR=1) : jamais actif sur le vrai site
if (import.meta.env && import.meta.env.VITE_EMULATEUR === "1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(base, "127.0.0.1", 8089);
}
export const db = base;
export const googleProvider = new GoogleAuthProvider();
