// Test des règles v49 (devis ajouté à la main « en attente ») — depuis app/ : node ../outils/regles-v49-emulateur.mjs
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-v49", firestore: { rules: readFileSync("../firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
await env.clearFirestore();
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const anonyme = env.unauthenticatedContext().firestore();
const d = (x = {}) => ({ service: "aeroport", serviceTitre: "Aéroport Ben Gourion", date: "2026-12-05", heure: "17:40", nom: "Cliente aéroport", telephone: "0541234567", moyenPaiement: "Bit", prixEstime: null, prixFinal: 380, surDevis: false, kmEstime: null, minutesEstimees: null, details: { detailDevis: "x" }, message: "DEVIS", statut: "en attente", source: "manuel", creeLe: serverTimestamp(), majLe: serverTimestamp(), ...x });
let ok = 0, ko = 0; const t = async (n, p) => { try { await p; ok++; } catch (e) { ko++; console.log("✗", n, String(e.message).slice(0, 120)); } };
await t("Rebecca enregistre un devis en attente", assertSucceeds(setDoc(doc(admin, "demandes", "d1"), d())));
await t("course acceptée : toujours possible", assertSucceeds(setDoc(doc(admin, "demandes", "d2"), d({ statut: "acceptee" }))));
await t("statut inventé refusé", assertFails(setDoc(doc(admin, "demandes", "d3"), d({ statut: "gratuit" }))));
await t("un inconnu ne crée pas de devis manuel", assertFails(setDoc(doc(anonyme, "demandes", "d4"), d())));
console.log(`v49 : ${ok} réussis, ${ko} échoués`); process.exit(0);
